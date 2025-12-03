import { GoogleGenAI, Schema, Type } from "@google/genai";
import { AnalysisResult, ChatMessage } from "../types";

// Define the schema for the structured JSON output
const analysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    item_info: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: "Exact name of the item" },
        brand: { type: Type.STRING, description: "Guessed brand or 'Unknown'" },
        category: { type: Type.STRING, description: "Product category" },
        colors: { type: Type.ARRAY, items: { type: Type.STRING } },
        materials: { type: Type.ARRAY, items: { type: Type.STRING } },
        pattern: { type: Type.STRING },
        style: { type: Type.STRING },
        quality_level: { type: Type.STRING, enum: ["Low", "Medium", "High"] },
      },
      required: ["name", "category", "quality_level", "colors", "materials", "style"],
    },
    stores: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          store_name: { type: Type.STRING, description: "Name of the online store" },
          product_title: { type: Type.STRING, description: "Search query or title for the item" },
          estimated_price: { type: Type.STRING, description: "Formatted price with currency symbol" },
          price_value: { type: Type.NUMBER, description: "Numeric price for sorting" },
          currency: { type: Type.STRING, description: "Currency code" },
          availability: { type: Type.STRING, description: "In Stock / Low Stock / Sold Out" },
          reliability: { type: Type.STRING, enum: ["High", "Medium", "Low"] },
          url_hint: { type: Type.STRING, description: "Direct search URL for the item on this store's website" },
        },
        required: ["store_name", "price_value", "reliability", "url_hint"],
      },
    },
    price_comparison: {
      type: Type.OBJECT,
      properties: {
        best_deal_store: { type: Type.STRING },
        price_difference_explanation: { type: Type.STRING },
        replica_check: { type: Type.STRING, enum: ["Likely Authentic", "Potential Replica", "Unsure"] },
        smart_recommendation: { type: Type.STRING },
      },
      required: ["best_deal_store", "smart_recommendation", "replica_check"],
    },
    alternatives: {
      type: Type.OBJECT,
      properties: {
        cheap_dupe: {
          type: Type.OBJECT,
          properties: { name: { type: Type.STRING }, price_range: { type: Type.STRING }, key_feature: { type: Type.STRING } }
        },
        medium_option: {
          type: Type.OBJECT,
          properties: { name: { type: Type.STRING }, price_range: { type: Type.STRING }, key_feature: { type: Type.STRING } }
        },
        premium_version: {
          type: Type.OBJECT,
          properties: { name: { type: Type.STRING }, price_range: { type: Type.STRING }, key_feature: { type: Type.STRING } }
        },
      },
      required: ["cheap_dupe", "medium_option", "premium_version"],
    },
  },
  required: ["item_info", "stores", "price_comparison", "alternatives"],
};

const getContextForCurrency = (currency: string) => {
  switch (currency) {
    case 'SAR': 
      return { 
        region: 'Saudi Arabia', 
        stores: 'Noon, Amazon SA, iHerb, Ninja, Jarir, Extra, Namshi, Nice One' 
      };
    case 'AED': 
      return { 
        region: 'United Arab Emirates', 
        stores: 'Amazon AE, Noon, Namshi, Dubizzle, Ounass' 
      };
    case 'USD': 
      return { 
        region: 'United States', 
        stores: 'Amazon, eBay, Walmart, Best Buy, Target, Nordstrom' 
      };
    case 'GBP': 
      return { 
        region: 'United Kingdom', 
        stores: 'Amazon UK, Argos, John Lewis, ASOS, Currys' 
      };
    case 'EUR': 
      return { 
        region: 'Europe', 
        stores: 'Amazon (DE/FR/IT), Zalando, MediaMarkt, Otto' 
      };
    case 'CAD': 
      return { 
        region: 'Canada', 
        stores: 'Amazon CA, Canadian Tire, Best Buy Canada, Hudson\'s Bay' 
      };
    case 'AUD': 
      return { 
        region: 'Australia', 
        stores: 'Amazon AU, Kmart, Target, Myer, David Jones, JB Hi-Fi' 
      };
    case 'JPY': 
      return { 
        region: 'Japan', 
        stores: 'Amazon JP, Rakuten, Yahoo Shopping, ZozoTown' 
      };
    default: 
      return { 
        region: 'Global', 
        stores: 'Amazon, AliExpress, eBay' 
      };
  }
};

export const analyzeImageWithGemini = async (base64Image: string, mimeType: string, currency: string = 'SAR'): Promise<AnalysisResult> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key is missing from environment variables.");

  const ai = new GoogleGenAI({ apiKey });
  const modelId = "gemini-2.5-flash";
  
  const context = getContextForCurrency(currency);

  const prompt = `
    Analyze the uploaded image of a product for the ${context.region} market using ${currency} currency.
    
    1. Identify the object, brand, and details (materials, color, style).
    
    2. Provide a list of online stores that ship to or operate in ${context.region}. 
       PRIORITIZE these stores: ${context.stores}.
       Also include global stores if they ship to this region.
    
    3. Estimated prices MUST be in ${currency}.
    
    4. Compare prices and determine if it might be a replica.
    
    5. Suggest alternatives (Cheap Dupe, Medium Option, Premium Version).
    
    IMPORTANT: For each store in the list, you MUST generate a valid 'url_hint'. 
    This should be a direct search URL for the identified product on that specific store's website. 
    Examples: 
    - Amazon: 'https://www.amazon.com/s?k=product+name'
    - Noon: 'https://www.noon.com/search?q=product+name'
    - Generic: Search URL structure for that site.

    Be realistic with price estimates in ${currency}.
    Ensure the output matches the JSON schema provided.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Image,
              mimeType: mimeType,
            },
          },
          {
            text: prompt,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: analysisSchema,
        temperature: 0.4,
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response text received from Gemini.");
    
    return JSON.parse(text) as AnalysisResult;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw error;
  }
};

export const chatWithAI = async (
  history: ChatMessage[], 
  userMessage: string, 
  productContext: AnalysisResult,
  currency: string = 'SAR'
): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key is missing.");

  const ai = new GoogleGenAI({ apiKey });
  const modelId = "gemini-2.5-flash";
  
  const context = getContextForCurrency(currency);

  const systemInstruction = `
    You are a helpful shopping assistant for the 'Image Finder' app, focused on the ${context.region} market.
    The user has uploaded an image of a product, and here is the analysis data you have about it:
    ${JSON.stringify(productContext)}

    Your goal is to answer the user's questions about this specific product, suggest styling tips, explain price differences in ${currency}, or help them find it on stores like ${context.stores}.
    Keep answers concise, friendly, and helpful. Do not output JSON, just plain text or markdown.
  `;

  // Convert history to Gemini format
  const contents = history.map(msg => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }]
  }));

  // Add current message
  contents.push({
    role: 'user',
    parts: [{ text: userMessage }]
  });

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
      }
    });

    return response.text || "I'm sorry, I couldn't generate a response.";
  } catch (error) {
    console.error("Chat Error:", error);
    return "Sorry, I'm having trouble connecting right now.";
  }
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = (error) => reject(error);
  });
};