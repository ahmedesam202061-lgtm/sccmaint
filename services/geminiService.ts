
import { GoogleGenAI } from "@google/genai";

/**
 * Consultation with Gemini based on project context
 * Uses gemini-3-flash-preview for speed and efficiency
 */
export const askGemini = async (question: string, contextData: any): Promise<string> => {
  // Fix: Create a new GoogleGenAI instance right before the call to ensure the latest API key is used.
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        { text: `Context data for SCC Alsharhan Management Dashboard: ${JSON.stringify(contextData)}` },
        { text: `User Question: ${question}` }
      ],
      config: {
        systemInstruction: "You are a professional project management consultant for SCC Alsharhan Contracting Company. Provide insights based on the provided data. Respond in Arabic.",
      },
    });
    
    return response.text || "عذراً، لم أتمكن من الحصول على رد مفيد في الوقت الحالي.";
  } catch (error) {
    console.error("Gemini Service Error:", error);
    return "حدث خطأ أثناء معالجة طلبك بواسطة الذكاء الاصطناعي.";
  }
};

/**
 * Generates a summary for the main dashboard view
 */
export const generateDashboardSummary = async (contextData: any): Promise<string> => {
  // Fix: Create a new GoogleGenAI instance right before the call to ensure the latest API key is used.
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        { text: `Summarize this construction dashboard data: ${JSON.stringify(contextData)}` }
      ],
      config: {
        systemInstruction: "Create a brief, professional summary of active teams and productivity in Arabic.",
      }
    });
    
    return response.text || "";
  } catch (error) {
    console.error("Gemini Summary Error:", error);
    return "";
  }
};
