import axios from 'axios';

export async function findUniversityUrl(universityName) {
  console.log(`🔍 Searching for: ${universityName}`);
  
  // Known university mappings (hardcoded for common ones)
  const knownUniversities = {
    'bielsko': 'https://ubb.edu.pl/en/',
    'ubb': 'https://ubb.edu.pl/en/',
    'bielsko-biala': 'https://ubb.edu.pl/en/',
    'lublin': 'https://www.umcs.pl/en/',
    'warsaw': 'https://www.uw.edu.pl/en/',
    'krakow': 'https://en.uj.edu.pl/',
    'gdansk': 'https://ug.edu.pl/en',
    'wroclaw': 'https://uni.wroc.pl/en/',
    'poznan': 'https://amu.edu.pl/en',
    'lodz': 'https://www.uni.lodz.pl/en'
  };
  
  const lowerName = universityName.toLowerCase();
  
  // Check known universities first
  for (const [key, url] of Object.entries(knownUniversities)) {
    if (lowerName.includes(key)) {
      console.log(`✅ Found in known universities: ${url}`);
      return url;
    }
  }
  
  // Try Wikipedia search
  const wikiUrl = await searchWikipedia(universityName);
  if (wikiUrl) return wikiUrl;
  
  // Try to construct URL from name
  const constructedUrl = constructUrlFromName(universityName);
  return constructedUrl;
}

async function searchWikipedia(universityName) {
  try {
    const searchTerm = universityName.replace(/Poland|University|of/gi, '').trim();
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(searchTerm + ' university')}&format=json&srlimit=1`;
    const response = await axios.get(searchUrl, { timeout: 5000 });
    
    if (response.data.query.search && response.data.query.search.length > 0) {
      const pageTitle = response.data.query.search[0].title;
      const wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(pageTitle)}`;
      console.log(`✅ Found Wikipedia: ${wikiUrl}`);
      return wikiUrl;
    }
  } catch (error) {
    console.log(`Wikipedia search failed: ${error.message}`);
  }
  return null;
}

function constructUrlFromName(universityName) {
  // Clean the name
  let cleanName = universityName
    .toLowerCase()
    .replace(/university|of|the|and|poland|college/gi, '')
    .replace(/[^a-z]/g, '')
    .trim();
  
  // Try different patterns
  const patterns = [
    `https://${cleanName}.edu.pl`,
    `https://www.${cleanName}.edu.pl`,
    `https://uni-${cleanName}.pl`,
    `https://www.uni-${cleanName}.pl`,
  ];
  
  console.log(`🔗 Guessing URL: ${patterns[0]}`);
  return patterns[0];
}