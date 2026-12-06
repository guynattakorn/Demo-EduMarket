// db/ai-coach.js
// Hybrid AI Coach สำหรับ Learning Loop:
// 1) ใช้ Gemini API (Free Tier, default: gemini-3.5-flash-lite) เมื่อมี GEMINI_API_KEY ใน .env
// 2) แคชผลลัพธ์ฝั่งเซิร์ฟเวอร์ตาม (roundId + payloadHash) เพื่อไม่เปลืองโควตาฟรี
// 3) Fallback อัตโนมัติเป็นโค้ชสูตรคำนวณเมื่อยังไม่มีคีย์ / ออฟไลน์ / โควตาเต็ม (แอปไม่พัง 100%)
const crypto = require('crypto');

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';

// In-memory cache (max 200 entries) keyed by hash of pre-computed round payload
const cache = new Map();
const MAX_CACHE = 200;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'สรุปภาพรวมรอบขายนี้ 1-2 ประโยคภาษาไทยเข้าใจง่ายระดับ ม.ปลาย' },
    strengths: {
      type: 'array',
      items: { type: 'string' },
      description: 'สิ่งที่นักเรียนทำได้ดีในรอบนี้ 1-2 ข้อสั้นๆ อ้างอิงตัวเลขจริง',
    },
    risks: {
      type: 'array',
      items: { type: 'string' },
      description: 'จุดที่ควรระวังหรือข้อมูลที่ยังขาด 1-2 ข้อสั้นๆ (ห้ามเดาเลขในช่องที่ยังไม่มีข้อมูล)',
    },
    nextQuestion: {
      type: 'string',
      description: 'คำถามชวนคิด 1 ข้อเพื่อให้นักเรียนตัดสินใจทดลองเปลี่ยนในรอบถัดไปเอง',
    },
  },
  required: ['summary', 'strengths', 'risks', 'nextQuestion'],
};

const SYSTEM_INSTRUCTION = [
  'คุณคือโค้ชธุรกิจห้องเรียน EduMarket ที่คุยกับนักเรียนมัธยมปลายด้วยภาษาไทยที่เป็นกันเอง กระชับ และชัดเจน',
  'กฎเคร่งครัด:',
  '1. ห้ามคำนวณเลขใหม่เอง ให้ใช้เฉพาะตัวเลขที่คำนวณส่งมาให้เท่านั้น',
  '2. ช่องที่ค่าเป็น null หรือ "ยังไม่มีข้อมูล" ห้ามเดาเป็น 0 เด็ดขาด ให้บอกชัดเจนว่ายังไม่มีข้อมูลและชวนบันทึกถ้าจำเป็น',
  '3. แยกยอด "สั่งซื้อ" กับ "ส่งมอบแล้ว" และระบุหน่วยขาย (ชิ้น/แพ็ก) ให้ตรงกับข้อมูล',
  '4. เน้นตั้งคำถามชวนคิดและเสนอทางเลือกทดลอง ไม่สั่งคำตอบสำเร็จรูป',
  '5. ตอบเป็น JSON ตาม schema เท่านั้น สั้นกระชับอ่านจบใน 20 วินาทีบนจอมือถือ',
].join('\n');

function hashPayload(payload) {
  return crypto.createHash('sha1').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
}

/** Deterministic fallback coach when GEMINI_API_KEY is missing, offline, or rate-limited */
function buildFallbackCoach(payload, fallbackReason) {
  const unit = payload.unitLabel || 'ชิ้น';
  const mode = payload.saleMode === 'preorder' ? 'พรีออเดอร์' : 'พร้อมขาย';
  const ordered = Number(payload.orders?.orderedUnits || 0);
  const delivered = Number(payload.orders?.deliveredUnits || 0);
  const prepared = payload.plan?.preparedQty;
  const expected = payload.plan?.expectedDemand;
  const cap = payload.plan?.bookingCap;
  const capacity = payload.plan?.capacityQty;
  const be = payload.cost?.breakEvenUnits;
  const contrib = payload.cost?.contributionPerUnit;
  const missingActuals = [];
  if (payload.actuals?.leftoverQty === null || payload.actuals?.leftoverQty === undefined) missingActuals.push('ของเหลือจริง');
  if (payload.actuals?.actualTotalCost === null || payload.actuals?.actualTotalCost === undefined) missingActuals.push('ต้นทุนที่จ่ายจริง');

  const strengths = [];
  const risks = [];

  if (delivered > 0 && be !== null && be !== undefined && delivered >= be) {
    strengths.push(`ส่งมอบแล้ว ${delivered} ${unit} ผ่านจุดคุ้มทุน (${be} ${unit}) แล้ว`);
  } else if (ordered > 0) {
    strengths.push(`มียอดสั่งซื้อเข้ามาแล้ว ${ordered} ${unit} (ส่งมอบแล้ว ${delivered} ${unit})`);
  } else {
    strengths.push(`ตั้งแผน${mode}และบันทึกเหตุผลก่อนขายไว้ชัดเจน พร้อมใช้วัดผลเมื่อมีออเดอร์`);
  }

  if (payload.cost?.costsChecked) {
    strengths.push(`ตรวจรายการต้นทุนครบแล้ว เหลือส่วนต่าง ฿${contrib ?? '-'} ต่อ${unit}`);
  } else {
    risks.push('ยังไม่ได้ยืนยันการตรวจต้นทุนครบถ้วน อาจทำให้จุดคุ้มทุนคลาดเคลื่อน');
  }

  if (payload.saleMode === 'preorder') {
    if (cap && ordered >= cap) {
      risks.push(`ยอดสั่งถึงเพดานรับจอง ${cap} ${unit} แล้ว ก่อนขยายเพดานควรตรวจคอขวด "${payload.plan?.bottleneck || 'ขั้นตอนผลิต'}"`);
    } else if (cap && capacity && cap / capacity >= 0.9) {
      risks.push(`เพดานรับจองใช้กำลังผลิตถึง ${Math.round((cap / capacity) * 100)}% เผื่อเวลาส่งมอบน้อย`);
    }
  } else if (prepared !== null && prepared !== undefined && expected !== null && expected !== undefined) {
    if (prepared > expected) {
      risks.push(`เตรียมขาย ${prepared} ${unit} สูงกว่ายอดคาด ${expected} ${unit} (เผื่อ ${prepared - expected} ${unit}) ควรเช็กความเสี่ยงของเหลือ`);
    }
    if (ordered < expected) {
      risks.push(`ยอดสั่งจริง ${ordered} ${unit} ยังต่ำกว่าที่คาดไว้ ${expected - ordered} ${unit}`);
    }
  }

  if (missingActuals.length > 0) {
    risks.push(`ยังไม่มีข้อมูล ${missingActuals.join(' และ ')} — กด “บันทึกผลจริง” เมื่อปิดรอบเพื่อวัดกำไรจริง`);
  }

  const summary =
    payload.saleMode === 'preorder'
      ? `รอบ ${payload.roundNo} (${mode}) มีคนสั่ง ${ordered} ${unit} และส่งมอบแล้ว ${delivered} ${unit} จากเพดานรับจอง ${cap ?? '-'} ${unit}`
      : `รอบ ${payload.roundNo} (${mode}) เตรียมขาย ${prepared ?? '-'} ${unit} มีคนสั่ง ${ordered} ${unit} และส่งมอบแล้ว ${delivered} ${unit}`;

  const nextQuestion =
    payload.saleMode === 'preorder'
      ? `ถ้ารอบหน้าอยากรับจองเพิ่มจาก ${cap ?? ordered} ${unit} คุณจะแก้คอขวดที่ "${payload.plan?.bottleneck || 'ขั้นตอนที่ใช้เวลานานที่สุด'}" อย่างไรให้ส่งทันทุกออเดอร์?`
      : `ถ้ารอบหน้าขายในช่วงเวลาและทำเลใกล้เคียงกัน ลองปรับจำนวนเตรียมในตารางเทียบด้านล่างเป็น ${Math.max(1, ordered || expected || 1)} ${unit} แล้วดูว่าเงินจ่ายก่อนขายลดลงคุ้มกับโอกาสขายไหม?`;

  return {
    ok: true,
    source: 'local_coach',
    model: 'rule-based-fallback',
    fallbackReason: fallbackReason || null,
    cached: false,
    generatedAt: new Date().toISOString(),
    analysis: {
      summary,
      strengths: strengths.slice(0, 2),
      risks: risks.slice(0, 2),
      nextQuestion,
    },
  };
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
    const timer = setTimeout(() => controller.abort(), 25000);
    const resp = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: `วิเคราะห์รอบขายนี้จากข้อมูลที่คำนวณแล้ว:\n${JSON.stringify(payload)}` }],
          },
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 2048,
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
    if (!rawText) {
      return buildFallbackCoach(payload, 'empty_response');
    }
    const parsed = JSON.parse(rawText);

    if (!parsed || typeof parsed.summary !== 'string') {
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
        summary: String(parsed.summary || '').trim(),
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 2).map(String) : [],
        risks: Array.isArray(parsed.risks) ? parsed.risks.slice(0, 2).map(String) : [],
        nextQuestion: String(parsed.nextQuestion || '').trim(),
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

module.exports = { analyzeRound, DEFAULT_MODEL };
