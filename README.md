# TRATE

TRATE is an AI platform starter with an Expo mobile chat app and a Node.js API. The API keeps the Gemini key server-side.

## Requirements

- Node.js 20.18 or newer
- A Gemini API key
- Expo Go on a phone, or an iOS/Android simulator

## Run the API locally

1. Copy `server/.env.example` to `server/.env`.
2. Set `GEMINI_API_KEY` in `server/.env`.
3. Run:

   ```sh
   cd server
   npm start
   ```

The API listens on port `3001`. Its `/health` endpoint can be used to check that it is running.

## Deploy a limited test API on Render

1. Push this repository to GitHub and connect it to Render.
2. In Render, choose **New > Blueprint** and select this repository. Render reads `render.yaml` and asks you to provide `GEMINI_API_KEY` privately.
3. After the API deploys, copy its `https://...onrender.com` URL.

The test API allows 10 chat requests per minute across the whole server instance. This shared, in-memory limit resets when the process restarts and is not production-grade protection. Add sign-in and durable per-user quotas before a wider launch.

## Run the mobile app

1. Copy `mobile/.env.example` to `mobile/.env.local`.
2. Set `EXPO_PUBLIC_API_URL` to the API's reachable address:
   - Android emulator: `http://10.0.2.2:3001`
   - iOS simulator: `http://localhost:3001`
   - Physical phone on a local server: `http://<your-computer-LAN-IP>:3001` (phone and computer must share a network)
   - Render deployment: the `https://...onrender.com` URL from Render
3. Run:

   ```sh
   cd mobile
   npm start
   ```

Then scan the QR code with Expo Go. Restart Expo after changing `.env.local`.

The mobile app itself is not published to the app stores by deploying the API. Store releases require building and submitting the app separately.
