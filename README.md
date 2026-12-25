#  Event Poster Generator

A free, easy-to-use tool for creating professional event posters. Perfect for community organizers, churches, schools, and small businesses.

## Features

- 7 poster themes with a separate event-title font selector
- Customizable event details
- Instant preview
- High-resolution PNG and JPG downloads (800x1200px)
- Background-photo search from Unsplash or Pexels, plus local uploads
- Optional QR codes for registration links, contact details, or custom text
- 100% free and open source

## How to Use

1. Visit the live site: [Event Poster Generator](#)
2. Choose a theme and event-name font
3. Fill in your event details and customize the design
4. Review the live preview; on mobile, use **Preview poster** to jump to it and **Back to editor** to return
5. Download your poster!

Search background photos by topic, use a popular category, and switch between Unsplash and Pexels. Results include photographer credits and a **Load more photos** option. Pexels search needs `PEXELS_API_KEY`; Unsplash search needs `UNSPLASH_KEY`. Configure the keys as Vercel environment variables rather than putting them in client code. Pexels is optional; when its key is missing, users can switch to configured Unsplash search or upload a photo.

Optionally add a QR code from the QR section. Choose its size and position, use custom horizontal and vertical controls, and add a short label. QR codes are generated in the browser and are included in PNG, JPG, and A4 print-size downloads.

## Deployment Configuration

AI template recommendations use Groq and require `GROQ_API_KEY` to be set in the Vercel project environment variables.

## Built With

- HTML5 Canvas
- Vanilla JavaScript
- CSS3
- qrcode-generator 1.4.4 (MIT; see `vendor/qrcode-generator-LICENSE.txt`)

## Impact

Helping communities create professional event materials without needing design skills or expensive software.

## Author

Built by [Kaindi Safari](https://kaindisafari.github.io/personal-portfolio)

## License

Free to use for any purpose!