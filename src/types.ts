import { Type } from "@google/genai";

export interface Transaction {
  date: string;
  description: string;
  amount: number;
  category: string;
  notes: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const TRANSACTION_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      date: {
        type: Type.STRING,
        description: "The date of the transaction in YYYY-MM-DD format.",
      },
      description: {
        type: Type.STRING,
        description: "A clear description of the transaction.",
      },
      amount: {
        type: Type.NUMBER,
        description: "The transaction amount. Positive for deposits/income, negative for expenses/withdrawals.",
      },
      category: {
        type: Type.STRING,
        description: "Auto-detected category (e.g., groceries, dining, transport, salary, bills, etc.).",
      },
      notes: {
        type: Type.STRING,
        description: "Any additional notes or extracted metadata about the transaction.",
      },
    },
    required: ["date", "description", "amount", "category"],
  },
};

export const PROMPT = `Extract ALL transactions from this bank statement. 
Requirements:
1. Format all dates as YYYY-MM-DD.
2. Amounts must be numbers: positive for deposits/credits, negative for expenses/debits.
3. Auto-categorize each transaction based on its description.
4. Skip headers, footers, account summaries, totals, and non-transaction rows.
5. If there are multiple pages, process all of them.
6. Provide a clean, structured list of every single transaction found.`;
