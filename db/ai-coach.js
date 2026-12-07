// db/ai-coach.js
// Hybrid AI Coach สำหรับ Learning Loop:
// 1) POST /api/ai/analyze-round -> วิเคราะห์ 3 การ์ด (จุดแข็ง / จุดที่ควรระวัง / คำแนะนำจาก Gemini) + คำถามด่วน 3 ข้อ (พร้อม Cache)
// 2) POST /api/ai/ask-round     -> แชทถาม-ตอบเชิงลึกอ้างอิงตัวเลขจริงของรอบนั้น
// 3) Fallback อัตโนมัติเป็นโค้ชสูตรคำนวณเมื่อยังไม่มีคีย์ / ออฟไลน์ / โควตาเต็ม (แอปไม่พัง 100%)
const crypto = require('crypto');

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';

// In-memory cache (max 200 entries) keyed by hash of pre-computed round payload
const cache = new Map();
const MAX_CACHE = 200;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    strengths: {
      type: 'string',
      description: 'จุดแข็งที่ทำได้ดีในรอบนี้ 2-3 ประโยคภาษาไทย อ้างอิงตัวเลขจริง',
    },
    watchouts: {
      type: 'string',
      description: 'จุดที่ควรระวังหรือโอกาสที่หลุดมือ 2-3 ประโยคภาษาไทย (ห้ามเดาเลขในช่องที่ยังไม่มีข้อมูล)',
    },
    advice: {
      type: 'string',
      description: 'คำแนะนำเชิงปฏิบัติ 1-2 ข้อสำหรับรอบถัดไป ระบุตัวเลขผลลัพธ์ที่คาดว่าจะดีขึ้นได้',
    },
    quickQuestions: {
      type: 'array',
      items: { type: 'string' },
      description: 'คำถามด่วนสั้นๆ 3 ข้อที่นักเรียนควรถามต่อเกี่ยวกับรอบนี้',
    },
  },
  required: ['strengths', 'watchouts', 'advice', 'quickQuestions'],
};

const SYSTEM_INSTRUCTION = [
  'คุณคือ AI Gemini ที่ปรึกษาธุรกิจห้องเรียน EduMarket ที่คุยกับนักเรียนมัธยมปลายด้วยภาษาไทยที่เป็นกันเอง กระชับ และชัดเจน',
  'กฎเคร่งครัด:',
  '1. ห้ามคำนวณเลขใหม่เอง ให้ใช้เฉพาะตัวเลขที่คำนวณส่งมาให้เท่านั้น',
  '2. ช่องที่ค่าเป็น null หรือ "ยังไม่มีข้อมูล" ห้ามเดาเป็น 0 เด็ดขาด ให้บอกชัดเจนว่ายังไม่มีข้อมูล',
  '3. ระบุหน่วยขาย (ชิ้น/แพ็ก) ให้ตรงกับข้อมูลจริงของสินค้า',
  '4. ถ้ามีประวัติ experiments (การลองปรับก่อน-หลังของนักเรียน) ให้อ้างอิงสิ่งที่นักเรียนลองทำไปแล้วว่าได้ผลตามสมมติฐานไหม และแนะนำก้าวถัดไปที่ไม่ซ้ำเดิม',
  '5. ตอบเป็น JSON ตาม schema เท่านั้น กระชับอ่านง่ายบนจอมือถือ',
].join('\n');

const CHAT_SYSTEM_INSTRUCTION = [
  'คุณคือ AI Gemini ที่ปรึกษาธุรกิจสำหรับนักเรียนในแพลตฟอร์ม EduMarket',
  'ตอบเป็นภาษาไทยที่เข้าใจง่าย กระชับ เป็นกันเอง 3-5 บรรทัด โดยอ้างอิงตัวเลขจริงและประวัติการลองปรับ (experiments) ที่ส่งมาเท่านั้น',
  'ห้ามเดาตัวเลขในช่องที่ยังไม่มีข้อมูล และลงท้ายด้วยแนวทางหรือคำถามที่นักเรียนเอาไปลองทำต่อได้จริง',
].join('\n');

function hashPayload(payload) {
  return crypto.createHash('sha1').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
}

function extractTextFromGenerateContent(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
    .join('')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

/** Deterministic fallback for 3-card analysis */
function buildFallbackCoach(payload, fallbackReason) {
  const unit = payload.unitLabel || 'ชิ้น';
  const name = payload.productName || 'สินค้า';
  const mode = payload.saleMode === 'preorder' ? 'พรีออเดอร์' : 'พร้อมขาย';
  const sold = Number(payload.orders?.deliveredUnits || 0);
  const ordered = Number(payload.orders?.orderedUnits || 0);
  const target = payload.plan?.expectedDemand ?? payload.plan?.bookingCap ?? null;
  const actualQty = payload.plan?.preparedQty ?? payload.plan?.bookingCap ?? null;
  const be = payload.cost?.breakEvenUnits;
  const price = payload.plan?.price;
  const profit = payload.financial?.netProfit;
  const matchScore = payload.audienceCheck?.matchScore;

  const strengths =
    payload.saleMode === 'preorder'
      ? `รูปแบบ${mode}ของ "${name}" ช่วยคุมต้นทุนได้ดี (สั่ง ${ordered} ${unit}, ส่งมอบแล้ว ${sold} ${unit})${
          be !== null && be !== undefined && sold >= be ? ` ผ่านจุดคุ้มทุน ${be} ${unit} แล้ว` : ''
        }${matchScore ? ` และตรงกลุ่มเป้าหมายหลักถึง ${matchScore}%` : ''}`
      : `ตั้งราคา ${price ?? '-'} บาท/${unit} ทำให้ปิดการขายได้ ${ordered} ${unit} (ส่งมอบแล้ว ${sold} ${unit})${
          target && ordered >= target ? ` ถึงเป้าที่ตั้งไว้ ${target} ${unit}` : ''
        }${matchScore ? ` โดยตรงกลุ่มเป้าหมายหลัก ${matchScore}%` : ''}`;

  const leftoverEst = actualQty !== null && actualQty !== undefined ? Math.max(0, actualQty - ordered) : null;
  const watchouts =
    payload.saleMode === 'preorder'
      ? `ยังมีโควตาเหลือ ${leftoverEst ?? '-'} ${unit} จากเพดาน ${actualQty ?? '-'} ${unit} และควรจับตาคอขวด "${
          payload.plan?.bottleneck || 'ขั้นตอนการผลิต'
        }" ก่อนขยายเพดานรับจองในรอบถัดไป`
      : `${
          leftoverEst > 0
            ? `เตรียมขาย ${actualQty} ${unit} แต่สั่งจริง ${ordered} ${unit} อาจมีของเหลือ ${leftoverEst} ${unit} ท้ายรอบ`
            : `ยอดสั่งจริงใกล้เต็มจำนวนที่เตรียมไว้ (${actualQty ?? '-'} ${unit}) ระวังเสียโอกาสขายถ้ามีลูกค้ามาเพิ่ม`
        }${
          payload.actuals?.actualTotalCost === null
            ? ' และยังไม่ได้บันทึกต้นทุนจ่ายจริงทั้งหมด'
            : ''
        }`;

  const latestExp = Array.isArray(payload.experiments) && payload.experiments.length > 0 ? payload.experiments[0] : null;
  const expSummary = latestExp
    ? ` (หลังลองปรับ "${latestExp.changes}" ยอดสั่งเปลี่ยน ${latestExp.deltaOrdered >= 0 ? '+' : ''}${latestExp.deltaOrdered} ${unit})`
    : '';

  const advice =
    payload.saleMode === 'preorder'
      ? `เพิ่มภาพตัวอย่างชิ้นงานจริงในโพสต์แรกเพื่อดันอัตราคนทักแชท และวางแผนลดเวลาขั้นตอน "${
          payload.plan?.bottleneck || 'การเตรียมสินค้า'
        }"${expSummary}`
      : `โพสต์แจ้งจำนวนคงเหลือพร้อมรูปสินค้าจริงช่วงก่อนพักเบรก/หลังเลิกเรียน เพื่อปิดยอดส่วนที่เหลือให้ครบ${
          profit !== null && profit !== undefined ? ` (กำไรปัจจุบัน ${profit >= 0 ? '+' : ''}${profit} บาท)` : ''
        }${expSummary}`;

  return {
    ok: true,
    source: 'local_coach',
    model: 'rule-based-fallback',
    fallbackReason: fallbackReason || null,
    cached: false,
    generatedAt: new Date().toISOString(),
    analysis: {
      strengths,
      watchouts,
      advice,
      quickQuestions: [
        'ทำไมยอดขายรอบนี้ถึงออกมาแบบนี้?',
        'จุดไหนที่ทำให้เสียโอกาสทำกำไร?',
        'สรุปบทเรียนสั้นๆ 3 ข้อสำหรับรอบหน้า',
      ],
    },
  };
}

/** Deterministic fallback for interactive chat Q&A */
function buildFallbackChatReply(payload, question) {
  const q = String(question || '').trim();
  const unit = payload.unitLabel || 'ชิ้น';
  const name = payload.productName || 'สินค้า';
  const ordered = Number(payload.orders?.orderedUnits || 0);
  const delivered = Number(payload.orders?.deliveredUnits || 0);
  const revenue = Number(payload.financial?.revenue || 0);
  const totalCost = payload.financial?.totalCost;
  const netProfit = payload.financial?.netProfit;
  const be = payload.cost?.breakEvenUnits;

  if (q.includes('บทเรียน') || q.includes('3 ข้อ')) {
    return `สรุปบทเรียนสำคัญ 3 ข้อของ "${name}" รอบ ${payload.roundNo}: 1) ราคา ${payload.plan?.price ?? '-'} บาท/${unit} ปิดการขายได้ ${ordered} ${unit} (ส่งมอบแล้ว ${delivered} ${unit}) 2) จุดคุ้มทุนอยู่ที่ ${be ?? '-'} ${unit} ${
      be !== null && delivered >= be ? 'ซึ่งรอบนี้ผ่านจุดคุ้มทุนแล้ว' : 'ควรดันยอดส่งมอบให้ผ่านจุดคุ้มทุนก่อน'
    } 3) ใช้ข้อมูลช่องทางขายและกลุ่มลูกค้าในรอบนี้ปรับจำนวนเตรียมและเวลาโปรโมตในรอบถัดไปครับ`;
  }

  if (q.includes('เสียโอกาส') || q.includes('กำไร')) {
    const qty = payload.plan?.preparedQty ?? payload.plan?.bookingCap ?? 0;
    const gap = Math.max(0, qty - ordered);
    return `จุดที่กระทบกำไรของ "${name}" คือส่วนต่างระหว่างจำนวนที่ตั้งไว้ (${qty} ${unit}) กับยอดสั่งจริง (${ordered} ${unit})${
      gap > 0 ? ` ซึ่งยังมีช่องว่างอีก ${gap} ${unit}` : ''
    } ปัจจุบันรายรับส่งมอบอยู่ที่ ${revenue.toLocaleString('th-TH')} บาท${
      netProfit !== null && netProfit !== undefined ? ` กำไรสุทธิ ${netProfit >= 0 ? '+' : ''}${netProfit.toLocaleString('th-TH')} บาท` : ''
    } หากปิดยอดส่วนที่เหลือหรือลดต้นทุนผันแปรต่อ${unit}ลงได้ กำไรจะเพิ่มขึ้นทันทีครับ`;
  }

  return `จากข้อมูลรอบ ${payload.roundNo} ของ "${name}" มียอดสั่งซื้อ ${ordered} ${unit} และส่งมอบแล้ว ${delivered} ${unit} (รายรับ ${revenue.toLocaleString('th-TH')} บาท${
    totalCost !== null && totalCost !== undefined ? `, ต้นทุนรวม ${Number(totalCost).toLocaleString('th-TH')} บาท` : ''
  }${
    netProfit !== null && netProfit !== undefined ? `, กำไรสุทธิ ${netProfit >= 0 ? '+' : ''}${Number(netProfit).toLocaleString('th-TH')} บาท` : ''
  }) แนะนำให้ดูจุดคุ้มทุนที่ ${be ?? '-'} ${unit} คู่กับอัตราปิดการขายเพื่อตั้งแผนรอบถัดไปครับ`;
}

async function analyzeRound(payload, { forceRefresh = false } = {}) {
  const key = `${payload?.roundId || 'round'}:${hashPayload(payload)}`;
  if (!forceRefresh && cache.has(key)) {
    return { ...cache.get(key), cached: true };
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return buildFallbackCoach(payload, 'missing_api_key');
  }

  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const resp = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [
          {
            role: 'user',
            parts: [{ text: `วิเคราะห์รอบขายนี้จากข้อมูลที่คำนวณแล้ว:\n${JSON.stringify(payload)}` }],
          },
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 1500,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    });
    clearTimeout(timer);

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      console.warn(`[AI Coach] Gemini API HTTP ${resp.status}: ${errText.slice(0, 160)}`);
      return buildFallbackCoach(payload, resp.status === 429 ? 'quota_exceeded' : `http_${resp.status}`);
    }

    const data = await resp.json();
    const rawText = extractTextFromGenerateContent(data);
    if (!rawText) return buildFallbackCoach(payload, 'empty_response');

    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed.strengths !== 'string') {
      return buildFallbackCoach(payload, 'invalid_json');
    }

    const result = {
      ok: true,
      source: 'gemini',
      model,
      fallbackReason: null,
      cached: false,
      generatedAt: new Date().toISOString(),
      analysis: {
        strengths: String(parsed.strengths || '').trim(),
        watchouts: String(parsed.watchouts || '').trim(),
        advice: String(parsed.advice || '').trim(),
        quickQuestions:
          Array.isArray(parsed.quickQuestions) && parsed.quickQuestions.length > 0
            ? parsed.quickQuestions.slice(0, 3).map(String)
            : ['ทำไมยอดขายรอบนี้ถึงออกมาแบบนี้?', 'จุดไหนที่ทำให้เสียโอกาสทำกำไร?', 'สรุปบทเรียนสั้นๆ 3 ข้อ'],
      },
    };

    if (cache.size >= MAX_CACHE) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
    cache.set(key, result);
    return result;
  } catch (err) {
    console.warn('[AI Coach] Fallback triggered:', err.message);
    return buildFallbackCoach(payload, err.name === 'AbortError' ? 'timeout' : 'network_error');
  }
}

async function askRoundQuestion(payload, question, history = []) {
  const q = String(question || '').trim();
  if (!q) return { ok: false, error: 'Question is required' };

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return {
      ok: true,
      source: 'local_coach',
      model: 'rule-based-fallback',
      reply: buildFallbackChatReply(payload, q),
      generatedAt: new Date().toISOString(),
    };
  }

  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const recentHistory = Array.isArray(history)
    ? history.slice(-6).map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: String(m.text || '') }],
      }))
    : [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const resp = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: `${CHAT_SYSTEM_INSTRUCTION}\n\nข้อมูลรอบขายที่คำนวณแล้ว:\n${JSON.stringify(payload)}`,
            },
          ],
        },
        contents: [...recentHistory, { role: 'user', parts: [{ text: q }] }],
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 700,
        },
      }),
    });
    clearTimeout(timer);

    if (!resp.ok) {
      return {
        ok: true,
        source: 'local_coach',
        model: 'rule-based-fallback',
        reply: buildFallbackChatReply(payload, q),
        generatedAt: new Date().toISOString(),
      };
    }

    const data = await resp.json();
    const reply = extractTextFromGenerateContent(data);
    if (!reply) {
      return {
        ok: true,
        source: 'local_coach',
        model: 'rule-based-fallback',
        reply: buildFallbackChatReply(payload, q),
        generatedAt: new Date().toISOString(),
      };
    }

    return {
      ok: true,
      source: 'gemini',
      model,
      reply,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.warn('[AI Coach Chat] Fallback triggered:', err.message);
    return {
      ok: true,
      source: 'local_coach',
      model: 'rule-based-fallback',
      reply: buildFallbackChatReply(payload, q),
      generatedAt: new Date().toISOString(),
    };
  }
}

module.exports = { analyzeRound, askRoundQuestion, DEFAULT_MODEL };
