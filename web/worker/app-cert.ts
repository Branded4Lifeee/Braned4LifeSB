// The SHA-256 of the key the Android app is signed with, as AA:BB:…. Left
// empty here: the Website workflow fills it in from the signing key's secrets
// just before publishing (see .github/workflows/web.yml), so Android trusts
// this site to open branded4life.net links in the app.
export const APP_CERTS: string[] = [];
