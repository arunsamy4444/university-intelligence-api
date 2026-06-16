import { GoogleGenAI } from '@google/genai';
import axios from 'axios';

export async function findOfficialWebsite(universityName, apiKey) {
  console.log(`🎓 Finding official website for: ${universityName}`);
  
  // Method 1: Try known university mappings first
  const knownUrl = checkKnownUniversities(universityName);
  if (knownUrl) return knownUrl;
  
  // Method 2: Try Gemini AI to find official URL
  const geminiUrl = await findWithGemini(universityName, apiKey);
  if (geminiUrl && geminiUrl !== 'NULL') return geminiUrl;
  
  // Method 3: Try DuckDuckGo API (free, no key needed)
  const ddgUrl = await searchDuckDuckGo(universityName);
  if (ddgUrl) return ddgUrl;
  
  return null;
}

function checkKnownUniversities(universityName) {
  const knownUniversities = {
    // Polish Universities
    'bielsko': 'https://ubb.edu.pl/en/',
    'ubb': 'https://ubb.edu.pl/en/',
    'lublin': 'https://www.umcs.pl/en/',
    'umcs': 'https://www.umcs.pl/en/',
    'warsaw': 'https://www.uw.edu.pl/en/',
    'warszawa': 'https://www.uw.edu.pl/en/',
    'krakow': 'https://en.uj.edu.pl/',
    'jagiellonian': 'https://en.uj.edu.pl/',
    'gdansk': 'https://ug.edu.pl/en',
    'wroclaw': 'https://uni.wroc.pl/en/',
    'poznan': 'https://amu.edu.pl/en',
    'lodz': 'https://www.uni.lodz.pl/en',
    'łódź': 'https://www.uni.lodz.pl/en',
    
    // International Universities
    'harvard': 'https://www.harvard.edu/',
    'mit': 'https://www.mit.edu/',
    'stanford': 'https://www.stanford.edu/',
    'oxford': 'https://www.ox.ac.uk/',
    'cambridge': 'https://www.cam.ac.uk/'
  };
  
  const lowerName = universityName.toLowerCase();
  for (const [key, url] of Object.entries(knownUniversities)) {
    if (lowerName.includes(key)) {
      console.log(`✅ Found in known universities: ${url}`);
      return url;
    }
  }
  return null;
}

async function findWithGemini(universityName, apiKey) {
  try {
    const ai = new GoogleGenAI({ apiKey });
    
    const prompt = `Find the official university website for "${universityName}".

CRITICAL RULES:
1. Return ONLY the URL, no explanation or other text
2. Must be the official .edu, .edu.pl, .ac.uk, or university domain
3. Prefer English version if available (look for /en/ in URL)
4. If you're not 100% sure, return NULL
5. Do NOT return Wikipedia, Facebook, or social media links

Examples:
- "University of Warsaw" → https://www.uw.edu.pl/en/
- "UBB Poland" → https://ubb.edu.pl/en/
- "University of Lodz" → https://www.uni.lodz.pl/en/
- "Harvard" → https://www.harvard.edu/

Output format (URL only or NULL):`;

    const result = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    const url = result.text.trim();
    console.log(`🤖 Gemini suggested: ${url}`);
    
    // Validate URL format
    if (url && url !== 'NULL' && (url.startsWith('http://') || url.startsWith('https://'))) {
      // Verify URL works
      const isValid = await verifyUrlWorks(url);
      if (isValid) return url;
    }
    
    return null;
  } catch (error) {
    console.log(`Gemini search failed: ${error.message}`);
    return null;
  }
}

async function searchDuckDuckGo(universityName) {
  try {
    const searchTerm = `${universityName} official university website`;
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(searchTerm)}&format=json&no_html=1&skip_disambig=1`;
    const response = await axios.get(url, { timeout: 5000 });
    
    // Check AbstractURL first
    if (response.data.AbstractURL) {
      const abstractUrl = response.data.AbstractURL;
      if (isValidUniversityUrl(abstractUrl)) {
        console.log(`✅ Found via DuckDuckGo: ${abstractUrl}`);
        return abstractUrl;
      }
    }
    
    // Check RelatedTopics
    if (response.data.RelatedTopics && response.data.RelatedTopics.length > 0) {
      for (const topic of response.data.RelatedTopics) {
        if (topic.FirstURL && isValidUniversityUrl(topic.FirstURL)) {
          console.log(`✅ Found via DuckDuckGo topic: ${topic.FirstURL}`);
          return topic.FirstURL;
        }
      }
    }
  } catch (error) {
    console.log(`DuckDuckGo search failed: ${error.message}`);
  }
  return null;
}

async function verifyUrlWorks(url) {
  try {
    const response = await axios.get(url, {
      timeout: 5000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    return response.status === 200;
  } catch {
    return false;
  }
}

function isValidUniversityUrl(url) {
  const validDomains = ['.edu', '.edu.pl', '.ac.uk', '.edu.au', '.edu.cn'];
  const invalidKeywords = ['wikipedia', 'facebook', 'twitter', 'instagram', 'youtube', 'linkedin'];
  
  const lowerUrl = url.toLowerCase();
  
  // Check for invalid keywords
  for (const keyword of invalidKeywords) {
    if (lowerUrl.includes(keyword)) return false;
  }
  
  // Check for valid domains
  for (const domain of validDomains) {
    if (lowerUrl.includes(domain)) return true;
  }
  
  return false;
}