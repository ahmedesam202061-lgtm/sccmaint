
import { GoogleGenAI } from "@google/genai";
import { AppData } from "../types";

// Note: API Key must be obtained exclusively from process.env.API_KEY

const SYSTEM_INSTRUCTION = `
أنت مساعد ذكي ومحلل بيانات لنظام إدارة فرق الصيانة (نظام الشرهان).
دورك هو مساعدة مدير المشروع في اتخاذ القرارات وتحليل البيانات.
البيانات تحتوي على:
- teams: الفرق (المركبات، السائقين، الفنيين، الحالة).
- users: المستخدمين.
- departments: الأقسام.

قواعد الإجابة:
1. كن دقيقاً ومختصراً.
2. تحدث باللغة العربية الرسمية.
3. ركز على الأرقام والإحصائيات المهمة.
`;

export const askGemini = async (question: string, contextData: AppData): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey || apiKey === '') {
    console.error("API_KEY is missing in environment variables.");
    return "⚠️ تنبيه: مفتاح الـ API غير معرف حالياً. يرجى إضافته في إعدادات Vercel باسم API_KEY وإعادة عمل Deploy.";
  }

  // Use gemini-3-flash-preview for basic text tasks
  const ai = new GoogleGenAI({ apiKey: apiKey });

  const prompt = `
    البيانات الحالية للنظام (JSON):
    ${JSON.stringify(contextData)}
    
    سؤال المستخدم: ${question}
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      }
    });

    return response.text || "لم أستطع توليد إجابة.";
  } catch (error: any) {
    console.error("Gemini Error:", error);
    if (error?.status === 429 || error?.toString().includes('429') || error?.toString().includes('quota')) {
        return "⚠️ عذراً، تم تجاوز حد الاستخدام المسموح به للمساعد الذكي حالياً. يرجى المحاولة لاحقاً.";
    }
    if (error?.toString().includes('API key not valid')) {
        return "⚠️ مفتاح الـ API المضاف غير صالح. يرجى التأكد من المفتاح في Google AI Studio.";
    }
    return "حدث خطأ أثناء الاتصال بالمساعد الذكي. تأكد من إعدادات السحابة.";
  }
};

export const generateDashboardSummary = async (contextData: AppData): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey || apiKey === '') return "";

  const ai = new GoogleGenAI({ apiKey: apiKey });

  const prompt = `
    قم بتحليل بيانات الصيانة التالية وقدم "ملخص تنفيذي" سريع (لا يتجاوز 3 جمل) يظهر في لوحة التحكم.
    ركز على: الفرق المتوقفة، النقص في العمالة، أو السيارات المستأجرة.
    ابدأ الملخص مباشرة بدون مقدمات.
    
    البيانات:
    ${JSON.stringify(contextData)}
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      }
    });

    return response.text || "";
  } catch (error: any) {
    console.error("Gemini Summary Error:", error);
    return "";
  }
};
