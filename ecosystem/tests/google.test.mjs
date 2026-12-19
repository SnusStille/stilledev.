import {test} from "node:test";
import assert from "node:assert/strict";
import * as oidc from "openid-client";
import {generateKeyPair,exportJWK,SignJWT} from "jose";
import {beginGoogle,finishGoogle} from "../server/google.mjs";

// Exercise the real OIDC client against an in-memory provider. No credentials,
// browser account, outbound request or live Google token is used in this test.
test("Google sign-in binds PKCE, state, nonce, issuer and verified email to one session",async()=>{
  const base="https://www.stilledev.se",issuer="https://example.test";
  const config=new oidc.Configuration({
    issuer,authorization_endpoint:issuer+"/authorize",token_endpoint:issuer+"/token",
    jwks_uri:issuer+"/keys",id_token_signing_alg_values_supported:["RS256"]
  },"test-client","test-secret");
  oidc.enableNonRepudiationChecks(config);
  const {privateKey,publicKey}=await generateKeyPair("RS256");
  const {url,transaction:tx}=await beginGoogle(base,config);
  const auth=new URL(url).searchParams;
  assert.equal(auth.get("redirect_uri"),base+"/ecosystem/");
  assert.equal(auth.get("scope"),"openid email");
  assert.equal(auth.get("code_challenge"),await oidc.calculatePKCECodeChallenge(tx.verifier));
  assert.equal(auth.get("code_challenge_method"),"S256");
  assert(!url.includes(tx.verifier));
  const reply={state:tx.state,code:"test-code"};
  let verified=true;
  config[oidc.customFetch]=async (target,init)=>{
    if(String(target)===issuer+"/keys")
      return Response.json({keys:[{...await exportJWK(publicKey),kid:"test-key"}]});
    assert.equal(String(target),issuer+"/token");
    const body=new URLSearchParams(init.body);
    assert.equal(body.get("code_verifier"),tx.verifier);
    const id_token=await new SignJWT({
      nonce:auth.get("nonce"),email:"stille@example.test",email_verified:verified
    }).setProtectedHeader({alg:"RS256",kid:"test-key"}).setIssuer(issuer)
      .setAudience("test-client").setSubject("test-user").setIssuedAt().setExpirationTime("5m").sign(privateKey);
    return Response.json({access_token:"test-access",token_type:"Bearer",id_token});
  };
  assert.deepEqual(await finishGoogle(base,tx,reply,config),{email:"stille@example.test",subject:"test-user"});
  for(const changed of [{nonce:"different"},{state:"different"},{until:0},{redirect:issuer}])
    await assert.rejects(()=>finishGoogle(base,{...tx,...changed},reply,config));
  verified=false;
  await assert.rejects(()=>finishGoogle(base,tx,reply,config));
});
