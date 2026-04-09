require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const https = require('https');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '1.0.0',
    apiKeySet: !!process.env.ANTHROPIC_API_KEY,
    timestamp: new Date().toISOString()
  });
});

// ── Currency Analysis Endpoint ────────────────────────────────────────────────
app.post('/api/analyze', async (req, res) => {
  const { imageBase64, imageType, denomination } = req.body;

  // Validate inputs
  if (!imageBase64) return res.status(400).json({ error: 'No image provided' });
  if (!denomination) return res.status(400).json({ error: 'No denomination specified' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'Server not configured. Please set ANTHROPIC_API_KEY in your .env file.'
    });
  }

  const DENOM_INFO = {
    "1000":  {
      label: "One Thousand Shillings",
      color: "grey/brown",
      features: ["Crested Crane watermark", "Embedded security thread", "Intaglio raised numerals", "UV fluorescent fibres", "Black serial number"],
      description: "The UGX 1,000 note is grey/brown. Check: hold to light for Crested Crane watermark, feel raised intaglio numerals, security thread runs vertically."
    },
    "2000":  {
      label: "Two Thousand Shillings",
      color: "blue/green",
      features: ["Crested Crane watermark", "Metallic security thread", "Intaglio raised text", "UV reactive fibres", "Microprinting border"],
      description: "The UGX 2,000 note is blue/green. Check: metallic security thread, Crested Crane watermark when held to light, intaglio raised printing."
    },
    "10000": {
      label: "Ten Thousand Shillings",
      color: "predominantly orange/brown",
      features: ["Crested Crane watermark", "Metallic security thread", "Intaglio raised text", "UV fluorescent fibres", "Microprinting border", "Dual-colour serial number"],
      description: "The UGX 10,000 note is orange/brown. Intaglio raised text, embedded security thread, dual-colour serial number, Crested Crane watermark."
    },
    "20000": {
      label: "Twenty Thousand Shillings",
      color: "predominantly purple",
      features: ["Crested Crane + 20000 watermark", "Color-shifting ink numeral", "Security thread with BOU text", "Latent image BOU/20000", "Intaglio raised print", "UV reactive fibres"],
      description: "The UGX 20,000 note is purple. Tilt to see color-shifting ink on denomination numeral. Security thread reads 'BANK OF UGANDA'. Latent image shows BOU/20000."
    },
    "50000": {
      label: "Fifty Thousand Shillings",
      color: "predominantly red/brown",
      features: ["Crested Crane watermark", "Holographic foil stripe", "Optically variable ink (OVI)", "Windowed security thread", "Microtext & intaglio printing", "See-through register feature"],
      description: "The UGX 50,000 note has a holographic stripe that changes when tilted. See-through register aligns front-to-back. Windowed security thread, OVI denomination numeral."
    }
  };

  const denom = DENOM_INFO[denomination];
  if (!denom) return res.status(400).json({ error: 'Invalid denomination. Use: 1000, 2000, 10000, 20000, or 50000' });

  const systemPrompt = `You are a Bank of Uganda (BOU) certified banknote forensic examiner. Analyze the provided image of a UGX ${denomination} (${denom.label}) note for authenticity.

The UGX ${denomination} note is ${denom.color} in color.

Security features to check for this denomination:
${denom.features.map(f => '- ' + f).join('\n')}

Context: ${denom.description}

Your task: Examine the image carefully for visual authenticity markers. Look for print sharpness, color consistency, visible security features, serial number format, and any signs of photocopying or digital printing artifacts.

Respond ONLY with a single valid JSON object. No explanation, no markdown, no code fences. Exactly this structure:
{"verdict":"REAL","confidence":82,"denomination_match":"YES","watermark":"PRESENT","security_thread":"PRESENT","print_quality":"GOOD","serial_format":"VALID","color_accuracy":"GOOD","summary":"Note appears genuine with clear security features visible including sharp intaglio print and correct color tones."}

Field rules:
- verdict: REAL | FAKE | UNCERTAIN
- confidence: integer 0-100
- denomination_match: YES | NO | UNCLEAR
- watermark: PRESENT | ABSENT | UNCLEAR
- security_thread: PRESENT | ABSENT | UNCLEAR  
- print_quality: GOOD | POOR | UNCLEAR
- serial_format: VALID | INVALID | UNCLEAR
- color_accuracy: GOOD | POOR | UNCLEAR
- summary: max 180 characters, specific about what you observe`;

  const requestBody = JSON.stringify({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 350,
    system: systemPrompt,
    messages: [{
      role: "user",
      content: [
        {
          type: "image",
          source: {
            type: "base64",
            media_type: imageType || "image/jpeg",
            data: imageBase64
          }
        },
        {
          type: "text",
          text: `Analyze this UGX ${denomination} banknote image for authenticity. Return JSON only.`
        }
      ]
    }]
  });

  // Call Anthropic API via Node https (no extra dependencies needed)
  const options = {
    hostname: 'api.anthropic.com',
    path: '/v1/messages',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'Content-Length': Buffer.byteLength(requestBody)
    },
    timeout: 12000
  };

  const apiReq = https.request(options, (apiRes) => {
    let body = '';
    apiRes.on('data', chunk => body += chunk);
    apiRes.on('end', () => {
      try {
        const parsed = JSON.parse(body);
        if (apiRes.statusCode !== 200) {
          return res.status(apiRes.statusCode).json({
            error: parsed.error?.message || 'Anthropic API error',
            details: parsed
          });
        }

        const rawText = (parsed.content || [])
          .map(b => b.text || '')
          .join('')
          .trim();

        // Robustly extract JSON from response
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
          return res.status(500).json({ error: 'Could not parse AI response', raw: rawText.slice(0, 200) });
        }

        let result;
        try {
          result = JSON.parse(jsonMatch[0]);
        } catch {
          return res.status(500).json({ error: 'Invalid JSON from AI', raw: rawText.slice(0, 200) });
        }

        // Sanitize and return
        res.json({
          verdict: String(result.verdict || 'UNCERTAIN').toUpperCase(),
          confidence: Math.max(0, Math.min(100, Number(result.confidence) || 50)),
          denomination_match: String(result.denomination_match || 'UNCLEAR').toUpperCase(),
          watermark: String(result.watermark || 'UNCLEAR').toUpperCase(),
          security_thread: String(result.security_thread || 'UNCLEAR').toUpperCase(),
          print_quality: String(result.print_quality || 'UNCLEAR').toUpperCase(),
          serial_format: String(result.serial_format || 'UNCLEAR').toUpperCase(),
          color_accuracy: String(result.color_accuracy || 'UNCLEAR').toUpperCase(),
          summary: String(result.summary || 'Analysis complete.').slice(0, 300),
          denomination: denomination,
          analyzed_at: new Date().toISOString()
        });

      } catch (e) {
        res.status(500).json({ error: 'Failed to process API response: ' + e.message });
      }
    });
  });

  apiReq.on('timeout', () => {
    apiReq.destroy();
    res.status(504).json({ error: 'Analysis timed out. Please try again with a clearer image.' });
  });

  apiReq.on('error', (e) => {
    res.status(502).json({ error: 'Could not reach AI service: ' + e.message });
  });

  apiReq.write(requestBody);
  apiReq.end();
});

// ── Catch-all: serve frontend ─────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════════╗');
  console.log('  ║   UGX Currency Detector — Server Started     ║');
  console.log('  ╠══════════════════════════════════════════════╣');
  console.log(`  ║   URL:  http://localhost:${PORT}                  ║`);
  console.log(`  ║   API Key: ${process.env.ANTHROPIC_API_KEY ? '✅ Configured' : '❌ MISSING — set in .env'}        ║`);
  console.log('  ╚══════════════════════════════════════════════╝');
  console.log('');
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log('  ⚠️  WARNING: ANTHROPIC_API_KEY not set in .env file!');
    console.log('  ⚠️  Analyses will fail until you add your API key.\n');
  }
});
