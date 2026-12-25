export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const query = typeof req.query.query === 'string' ? req.query.query.trim() : '';
  if (!query || query.length > 120) {
    return res.status(400).json({ error: 'Enter a search term up to 120 characters.' });
  }

  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) {
    console.error('PEXELS_API_KEY is not configured');
    return res.status(503).json({
      error: 'Pexels search is not configured yet. Switch to Unsplash or upload a photo.'
    });
  }

  const pageQuery = typeof req.query.page === 'string' ? req.query.page : '1';
  const requestedPage = Number.parseInt(pageQuery, 10);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100) : 1;
  const url = new URL('https://api.pexels.com/v1/search');
  url.searchParams.set('query', query);
  url.searchParams.set('page', String(page));
  url.searchParams.set('per_page', '12');
  url.searchParams.set('orientation', 'portrait');

  try {
    const response = await fetch(url, {
      headers: { Authorization: apiKey },
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      console.error(`Pexels API returned HTTP ${response.status}`);
      return res.status(response.status === 429 ? 503 : 502).json({
        error: 'Pexels could not complete the photo search. Try again or switch to Unsplash.'
      });
    }

    const data = await response.json();
    return res.status(200).json({
      photos: data.photos,
      total_results: data.total_results,
      page: data.page,
      per_page: data.per_page
    });
  } catch (error) {
    console.error('Pexels request failed:', error);
    return res.status(502).json({ error: 'Pexels could not complete the photo search. Try again.' });
  }
}
