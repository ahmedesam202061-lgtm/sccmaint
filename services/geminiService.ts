
import { GoogleGenAI } from "@google/genai";
import { AppData } from "../types";

// Note: API Key must be obtained exclusively from process.env.API_KEY

const SYSTEM_INSTRUCTION = `
أنت مساعد ذكي ومحلل بيانات لنظام إدارة فرق الصيانة.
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
  if (!process.env.API_KEY) {
    console.error("API_KEY is missing in environment variables.");
    return "خطأ: لم يتم إعداد مفتاح API في متغيرات البيئة.";
  }

  // Use gemini-3-flash-preview for basic text tasks
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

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

    // Access .text property directly as per guidelines
    return response.text || "لم أستطع توليد إجابة.";
  } catch (error: any) {
    console.error("Gemini Error:", error);
    if (error?.status === 429 || error?.toString().includes('429') || error?.toString().includes('quota')) {
        return "⚠️ عذراً، تم تجاوز حد الاستخدام المسموح به للمساعد الذكي حالياً. يرجى المحاولة لاحقاً.";
    }
    return "حدث خطأ أثناء الاتصال بالمساعد الذكي.";
  }
};

export const generateDashboardSummary = async (contextData: AppData): Promise<string> => {
  if (!process.env.API_KEY) return "";

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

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

    // Access .text property directly as per guidelines
    return response.text || "";
  } catch (error: any) {
    console.error("Gemini Summary Error:", error);
    // Handle Quota Exceeded
    if (
        error?.status === 429 || 
        error?.response?.status === 429 || 
        error?.toString().includes('429') || 
        error?.toString().includes('quota')
    ) {
        return "⚠️ تم تجاوز الحد المسموح به للذكاء الاصطناعي (Quota Exceeded). يمكنك المحاولة يدوياً لاحقاً.";
    }
    return "";
  }
};
