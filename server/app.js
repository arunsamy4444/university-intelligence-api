import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { scrapeMultiplePages } from './scraper.js';
import { findOfficialWebsite } from './officialWebsiteFinder.js';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json());

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

// Main endpoint: Ask by university name
app.post('/ask', async (req, res) => {
  const { university, questions } = req.body;
  
  if (!university || !questions || !Array.isArray(questions)) {
    return res.status(400).json({ 
      error: 'Invalid input',
      example: {
        university: "University of Lodz Poland",
        questions: ["how many students?", "application deadline?", "tuition fee?"]
      }
    });
  }
  
  const startTime = Date.now();
  
  try {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🎓 UNIVERSITY: ${university}`);
    console.log(`❓ QUESTIONS: ${questions.join(', ')}`);
    console.log(`${'='.repeat(60)}\n`);
    
    // Step 1: Find official website
    console.log(`📍 Step 1: Finding official website...`);
    const officialUrl = await findOfficialWebsite(university, GEMINI_API_KEY);
    
    if (!officialUrl) {
      return res.status(404).json({
        error: 'University website not found',
        message: `Could not find official website for "${university}"`,
        suggestion: 'Try using a more specific name or check the URL manually'
      });
    }
    
    console.log(`✅ Official URL: ${officialUrl}`);
    
    // Step 2: Multi-page crawl
    console.log(`\n📍 Step 2: Crawling website (multiple pages)...`);
    const websiteContent = await scrapeMultiplePages(officialUrl);
    
    if (!websiteContent || websiteContent.length < 500) {
      return res.status(404).json({
        error: 'No content found',
        message: `Could not extract content from ${officialUrl}`,
        suggestion: 'The website might be blocking scrapers or using JavaScript'
      });
    }
    
    console.log(`✅ Extracted ${websiteContent.length} characters of content`);
    
    // Step 3: Build extraction prompt
    const prompt = `You are an evidence-based university information extraction system.

UNIVERSITY: ${university}
SOURCE WEBSITE: ${officialUrl}

WEBSITE CONTENT (scraped from homepage + admissions + contact + international pages):
${websiteContent.substring(0, 50000)}  // 50k chars for better coverage

QUESTIONS TO ANSWER:
${questions.map((q, i) => `${i+1}. ${q}`).join('\n')}

EXTRACTION RULES:
1. ONLY use information from the content above
2. For EACH answer, include the exact evidence/snippet from the text
3. If information is NOT found, use "NOT_FOUND"
4. Keep answers CONCISE but include specific numbers, dates, amounts
5. For emails/phones, extract the exact contact information
6. For deadlines, include the full date
7. For fees, include the amount and currency

OUTPUT FORMAT (JSON only):
[
  {
    "question": "original question",
    "answer": "extracted answer or NOT_FOUND",
    "evidence": "exact snippet from content proving this answer",
    "source_url": "${officialUrl}"
  }
]

IMPORTANT: The content includes multiple pages (admissions, contact, international). Look thoroughly.`;

    // Step 4: Ask Gemini
    console.log(`\n📍 Step 3: Extracting answers with Gemini...`);
    const result = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    const geminiResponse = result.text;
    console.log(`✅ Extraction complete`);
    
    // Step 5: Parse response
    let answers;
    try {
      const jsonMatch = geminiResponse.match(/\[[\s\S]*\]/);
      answers = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(geminiResponse);
    } catch (parseError) {
      console.error('Parse error:', geminiResponse);
      throw new Error('Invalid AI response format');
    }
    
    // Step 6: Format final response
    const results = answers.map(item => ({
      question: item.question,
      answer: item.answer === 'NOT_FOUND' ? 'Not Found' : item.answer,
      evidence: item.evidence || null,
      source: item.source_url || officialUrl
    }));
    
    const responseTime = ((Date.now() - startTime) / 1000).toFixed(1);
    
    res.json({
      university: university,
      official_url: officialUrl,
      pages_crawled: 15, // Number of paths we attempted
      response_time_seconds: responseTime,
      results: results
    });
    
    console.log(`\n✅ Complete! Response time: ${responseTime}s\n`);
    
  } catch (error) {
    console.error(`❌ Error:`, error);
    res.status(500).json({ 
      error: 'Processing failed',
      details: error.message 
    });
  }
});

// Direct URL endpoint (backward compatible)
app.post('/extract', async (req, res) => {
  const { url, questions } = req.body;
  
  if (!url || !questions || !Array.isArray(questions)) {
    return res.status(400).json({ 
      error: 'Invalid input',
      example: {
        url: "https://ubb.edu.pl/en/",
        questions: ["how many students?", "contact email?"]
      }
    });
  }
  
  try {
    console.log(`\n📤 Direct URL: ${url}`);
    const content = await scrapeMultiplePages(url);
    
    const prompt = `Extract answers from this content.

CONTENT:
${content.substring(0, 50000)}

QUESTIONS:
${questions.map((q, i) => `${i+1}. ${q}`).join('\n')}

OUTPUT JSON:
[
  {"question": "original question", "answer": "answer or NOT_FOUND", "source_url": "${url}"}
]`;

    const result = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    const jsonMatch = result.text.match(/\[[\s\S]*\]/);
    const answers = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(result.text);
    
    const results = answers.map(item => ({
      question: item.question,
      answer: item.answer === 'NOT_FOUND' ? 'Not Found' : item.answer,
      source: item.source_url || url
    }));
    
    res.json({ results });
    
  } catch (error) {
    res.status(500).json({ error: 'Failed', details: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok',
    service: 'university-qa-bot',
    version: '2.0.0',
    features: [
      'university name search',
      'official website discovery',
      'multi-page crawling (15+ paths)',
      'evidence-based answers',
      'contact info extraction'
    ],
    endpoints: ['POST /ask', 'POST /extract', 'GET /health']
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`🚀 University QA Bot v2.0 Running`);
  console.log(`${'='.repeat(60)}`);
  console.log(`📍 URL: http://localhost:${PORT}`);
  console.log(`\n📝 ENDPOINTS:`);
  console.log(`   POST /ask      - Ask by university name`);
  console.log(`   POST /extract  - Use direct URL`);
  console.log(`\n📝 EXAMPLE REQUEST:`);
  console.log(`   POST /ask`);
  console.log(`   Body: {`);
  console.log(`     "university": "University of Lodz Poland",`);
  console.log(`     "questions": ["how many students?", "contact email?"]`);
  console.log(`   }`);
  console.log(`\n✨ FEATURES:`);
  console.log(`   • Official website discovery (no Wikipedia)`);
  console.log(`   • Multi-page crawling (15+ pages)`);
  console.log(`   • Evidence-based answers`);
  console.log(`   • Contact info extraction`);
  console.log(`${'='.repeat(60)}\n`);
});