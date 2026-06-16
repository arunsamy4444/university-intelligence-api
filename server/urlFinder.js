import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function findOfficialWebsite(universityName) {
  console.log(`🔍 Finding official website for: ${universityName}`);
  
  const prompt = `Find the official university website URL for "${universityName}".

RULES:
- Return ONLY the official website URL
- Must be .edu, .edu.pl, .ac.uk, or country-specific edu domain
- Do NOT return Wikipedia, Facebook, LinkedIn, or any third-party sites
- Return NOT_FOUND if you cannot find the official URL

EXAMPLE OUTPUT:
https://www.uni.lodz.pl/en/

OUTPUT ONLY THE URL OR "NOT_FOUND":`;

  try {
    const result = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    let url = result.text.trim();
    
    if (url === 'NOT_FOUND' || !url.includes('http')) {
      console.log(`❌ Gemini could not find official URL`);
      return null;
    }
    
    console.log(`✅ Gemini found: ${url}`);
    return url;
    
  } catch (error) {
    console.error(`URL finding failed: ${error.message}`);
    return null;
  }
}