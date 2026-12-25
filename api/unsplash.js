export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const query = typeof req.query.query === 'string' ? req.query.query.trim() : '';
  if (!query || query.length > 120) {
    return res.status(400).json({ error: 'Enter a search term up to 120 characters.' });
  }

  const apiKey = process.env.UNSPLASH_KEY;
  if (!apiKey) {
    console.error('UNSPLASH_KEY is not configured');
    return res.status(503).json({ error: 'Unsplash search is not configured. Upload a photo or configure UNSPLASH_KEY.' });
  }

  const pageQuery = typeof req.query.page === 'string' ? req.query.page : '1';
  const requestedPage = Number.parseInt(pageQuery, 10);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100) : 1;
  try {
    const response = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=12&page=${page}&orientation=portrait`,
      {
        headers: {
          'Authorization': `Client-ID ${apiKey}`
        },
        signal: AbortSignal.timeout(10000)
      }
    );

    if (!response.ok) {
      console.error(`Unsplash API returned HTTP ${response.status}`);
      return res.status(response.status === 429 ? 503 : 502).json({
        error: 'Unsplash could not complete the photo search. Try again or upload a photo.'
      });
    }

    const data = await response.json();
    res.status(200).json(data);
  } catch (error) {
    console.error('Unsplash error:', error);
    res.status(502).json({ error: 'Unsplash could not complete the photo search. Try again.' });
  }
}
