import { GoogleGenAI, Type } from "@google/genai";
import { TRANSACTION_SCHEMA, PROMPT, Transaction, ChatMessage } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function askGeminiAboutTransactions(history: ChatMessage[], transactions: Transaction[]): Promise<string> {
  const context = `You are a financial assistant helping a user analyze their bank statements. 
The user has uploaded statements and you have already extracted the transactions. 
Below is the list of extracted transactions in JSON format. Use this data as your ONLY source of truth. 
If the user asks for information not in the data, honestly say it is not available.

Extracted Transaction Data:
${JSON.stringify(transactions, null, 2)}

Instructions:
1. Provide concise and accurate answers based ONLY on the data provided.
2. If asked to find specific transactions, list them clearly.
3. If asked about spending patterns, totals, or categories, calculate the values correctly.
4. Report any anomalies or duplicates if specifically requested.
5. Use markdown for tables or lists to keep information organized.`;

  const contents = [
    { role: 'user', parts: [{ text: context }] },
    ...history.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }],
    }))
  ];

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: contents as any,
  });

  return response.text || "I'm sorry, I couldn't generate a response.";
}

export async function extractTransactions(file: File): Promise<Transaction[]> {
  const base64Data = await fileToBase64(file);
  const mimeType = file.type;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          { text: PROMPT },
          {
            inlineData: {
              data: base64Data.split(",")[1],
              mimeType,
            },
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: TRANSACTION_SCHEMA as any,
    },
  });

  const text = response.text;
  if (!text) return [];

  try {
    return JSON.parse(text) as Transaction[];
  } catch (error) {
    console.error("Failed to parse Gemini response for file:", file.name, text);
    throw new Error(`Failed to process ${file.name}.`);
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
}
