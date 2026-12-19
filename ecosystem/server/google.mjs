import * as oidc from "openid-client";

const issuer = new URL("https://accounts.google.com");
const clientId = () => process.env.GOOGLE_CLIENT_ID?.trim();
const secret = () => process.env.GOOGLE_CLIENT_SECRET?.trim();
export const googleEnabled = () => Boolean(clientId()?.endsWith(".apps.googleusercontent.com") && secret());
let client;
async function configuration() {
  if (!googleEnabled()) throw Error();
  if (!client) {
    client = await oidc.discovery(issuer,clientId(),secret(),undefined,{
      execute: [oidc.enableNonRepudiationChecks],
      timeout: 8,
    });
  }
  return client;
}

// Authorization code + PKCE. The verifier and nonce never leave the server
// session except for the nonce sent in Google's authorization request.
export async function beginGoogle(base, config) {
  if (!config) config = await configuration();
  const verifier = oidc.randomPKCECodeVerifier();
  const state = oidc.randomState(), nonce = oidc.randomNonce();
  const redirect = new URL("/ecosystem/",base).href;
  const url = oidc.buildAuthorizationUrl(config,{
    redirect_uri:redirect, scope:"openid email", response_type:"code",
    prompt:"select_account", nonce, state,
    code_challenge_method:"S256", code_challenge:await oidc.calculatePKCECodeChallenge(verifier),
  });
  return {url:url.href, transaction:{verifier,state,nonce,redirect,until:Date.now()+600000}};
}
export async function finishGoogle(base, challenge, reply, config) {
  if(!challenge || challenge.until<=Date.now() || challenge.state!==reply.state ||
    challenge.redirect!==new URL("/ecosystem/",base).href ||
    typeof reply.code!=="string" || !reply.code || reply.code.length>2048) throw Error();
  const url=new URL(challenge.redirect);
  url.searchParams.set("code",reply.code);
  url.searchParams.set("state",reply.state);
  const tokens=await oidc.authorizationCodeGrant(config || await configuration(),url,{
    pkceCodeVerifier:challenge.verifier, expectedState:challenge.state,
    expectedNonce:challenge.nonce, idTokenExpected:true
  });
  const claims=tokens.claims();
  if(!claims?.sub || claims.email_verified!==true || typeof claims.email!=="string") throw Error();
  return {email:claims.email,subject:claims.sub};
}
