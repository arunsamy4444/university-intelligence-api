import axios from 'axios';
import * as cheerio from 'cheerio';

export async function scrapeAndClean(url, isMainPage = true) {
  try {
    console.log(`🌐 Fetching: ${url}`);
    
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeout: 10000,
      maxRedirects: 5
    });
    
    const html = response.data;
    const $ = cheerio.load(html);
    
    // Remove junk
    $('script, style, iframe, .cookie, .ad, .modal, .popup').remove();
    
    // Get content from main sections
    const selectors = ['main', 'article', '.main-content', '.content', '#content', 'body'];
    let mainContent = '';
    
    for (const selector of selectors) {
      const element = $(selector);
      if (element.length > 0) {
        mainContent = element.text();
        break;
      }
    }
    
    // Get footer for contact info (don't remove it)
    const footerContent = $('footer').text();
    const contactContent = $('.contact, .contact-info, .footer-contact, .address').text();
    
    let fullContent = mainContent + ' ' + footerContent + ' ' + contactContent;
    
    // Extract emails and phones
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const emails = fullContent.match(emailRegex) || [];
    
    const phoneRegex = /(?:\+\d{1,3}[\s-]?)?\(?\d{2,4}\)?[\s-]?\d{3}[\s-]?\d{3}/g;
    const phones = fullContent.match(phoneRegex) || [];
    
    // Clean content
    let cleanedContent = fullContent
      .replace(/\s+/g, ' ')
      .replace(/\n+/g, '\n')
      .replace(/(\d+)([a-z])/gi, '$1 $2')
      .replace(/([a-z])(\d+)/gi, '$1 $2')
      .trim();
    
    // Add extracted contact info
    if (emails.length > 0) {
      cleanedContent += `\n\n📧 Emails: ${emails.join(', ')}`;
    }
    if (phones.length > 0) {
      cleanedContent += `\n\n📞 Phones: ${phones.join(', ')}`;
    }
    
    return cleanedContent;
    
  } catch (error) {
    console.error(`❌ Failed to fetch ${url}: ${error.message}`);
    return '';
  }
}

export async function scrapeMultiplePages(baseUrl) {
  console.log(`\n📚 Starting multi-page crawl of: ${baseUrl}`);
  
  // Common important paths for university info
  const paths = [
    '',  // Homepage
    '/admissions',
    '/admissions/undergraduate',
    '/international',
    '/international/students',
    '/prospective-students',
    '/study',
    '/fees',
    '/tuition',
    '/fees-and-funding',
    '/contact',
    '/contact-us',
    '/about',
    '/about/history',
    '/en/admissions',
    '/en/international',
    '/en/study',
    '/en/contact'
  ];
  
  let allContent = '';
  const scrapedUrls = new Set();
  
  for (const path of paths) {
    // Build URL correctly
    let fullUrl = baseUrl.replace(/\/$/, '');
    if (path) {
      fullUrl = fullUrl + path;
    }
    
    // Skip if already scraped
    if (scrapedUrls.has(fullUrl)) continue;
    scrapedUrls.add(fullUrl);
    
    try {
      console.log(`  🔍 Checking: ${path || '/'}`);
      const content = await scrapeAndClean(fullUrl, false);
      
      if (content && content.length > 200) {
        allContent += `\n\n--- PAGE: ${path || 'Home'} ---\n${content}`;
        console.log(`  ✅ Found ${content.length} chars on ${path || 'home'}`);
      }
      
      // Small delay to be respectful
      await new Promise(resolve => setTimeout(resolve, 500));
      
    } catch (error) {
      console.log(`  ❌ No content on: ${path}`);
    }
  }
  
  console.log(`\n✅ Multi-page crawl complete. Total: ${allContent.length} chars`);
  return allContent;
}