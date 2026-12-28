import assert from "node:assert/strict";
import test from "node:test";
import { createMiCorreoClient } from "../src/lib/correo/client";
import { buildCorreoQuoteRequest, correoDimensionsSchema, miCorreoConfigurationStatus, resolveMiCorreoIntegrationConfig, ShippingQuoteError, type QuoteTransport } from "../src/lib/correo/contracts";
import { miCorreoExampleClient, miCorreoExampleInput } from "../src/lib/correo/emulator";

const now = () => Date.parse("2026-12-27T12:00:00Z");
const config = { environment: "qa" as const, username: "EXAMPLE_ONLY_USER", password: "EXAMPLE_ONLY_NOT_A_PASSWORD", customerId: "EXAMPLE_ONLY_CUSTOMER" };
const errorCode = (code: string) => (error: unknown) => error instanceof ShippingQuoteError && error.code === code;
const json = (data: unknown) => Response.json(data);
function transportFor(payload: unknown, inspect?: QuoteTransport): QuoteTransport {
  return async (url,init) => {
    if (url.endsWith("/token")) return json({ token: "EXAMPLE_ONLY_NOT_A_TOKEN" });
    if (inspect) await inspect(url,init);
    return json(payload);
  };
}
test("la configuración informa campos faltantes sin devolver credenciales ni activar ejemplos como producción", () => {
  const status = miCorreoConfigurationStatus({ CORREO_API_ENV: "production", CORREO_API_USERNAME: "<USUARIO>" });
  assert.equal(status.configured,false); assert.equal(status.missing.length,3);
  assert.equal(JSON.stringify(status).includes("<USUARIO>"),false);
  assert.throws(() => resolveMiCorreoIntegrationConfig({ CORREO_API_ENV: "qa" }), errorCode("DISABLED"));
});
test("límites del PDF aceptan bordes exactos y rechazan exceso por peso, lado o suma", () => {
  assert.equal(correoDimensionsSchema.safeParse({ weight: 50000,height: 200,width: 50,length: 50 }).success,true);
  for (const delta of [{ weight:50001 },{ height:201 },{ length:51 }])
    assert.equal(correoDimensionsSchema.safeParse({ weight:50000,height:200,width:50,length:50,...delta }).success,false);
  assert.equal(buildCorreoQuoteRequest(miCorreoExampleInput,config.customerId).mode,"single");
  const grouped = { ...miCorreoExampleInput, dimensions: [{ ...miCorreoExampleInput.dimensions[0],quantity:2 }] };
  assert.equal(buildCorreoQuoteRequest(grouped,config.customerId).mode,"grouped");
  assert.throws(() => buildCorreoQuoteRequest({ ...grouped, dimensions: [{ ...grouped.dimensions[0],weight:30000 }] },config.customerId),errorCode("INPUT"));
});
test("ejemplos recorren cotización simple, agrupación, apilamiento, sucursales y seguimiento sin red ni base", async () => {
  const client = miCorreoExampleClient(now);
  const single = await client.quote(miCorreoExampleInput);
  assert.equal(single.environment,"qa"); assert.equal(single.rates[0].priceCents,10001);
  const grouped = await client.quote({ ...miCorreoExampleInput, dimensions: [{ ...miCorreoExampleInput.dimensions[0],quantity:2 }] });
  assert.equal(grouped.mode,"grouped"); assert.equal(grouped.logicalPackage?.weight,1700);
  assert.equal((await client.calculatePackage(miCorreoExampleInput)).dimensions.weight,850);
  assert.equal((await client.agencies("B"))[0].provinceCode,"B");
  assert.equal((await client.tracking("EXAMPLE-ONLY"))[0].events.length,1);
  const connection = await client.checkConnection();
  assert.equal(connection.authenticated,true); assert.equal(JSON.stringify(connection).includes("TOKEN"),false);
});
test("agrupación usa rates/packages, conserva unidades y valida peso lógico e identidad", async () => {
  const input = { ...miCorreoExampleInput, dimensions: [{ ...miCorreoExampleInput.dimensions[0],quantity:2 }] };
  const payload = { customerId: config.customerId, validTo:"2026-12-27T10:00:00-03:00", dimensions: { weight:1700,height:30,width:40,length:40 },
    rates:[{ deliveredType:"S",productType:"CP",productName:"Retiro",price:100 },{ deliveredType:"D",productType:"EP",productName:"Domicilio",price:200,deliveryTimeMin:"1",deliveryTimeMax:"3" }] };
  const transport = transportFor(payload,async (url,init) => {
    assert.ok(url.endsWith("/rates/packages"));
    const body=JSON.parse(String(init.body)); assert.equal(body.dimensions[0].quantity,2); assert.equal(body.postalCodeOrigin,"1663");
    assert.equal(init.redirect,"error"); assert.equal(init.cache,"no-store"); return json({});
  });
  const quote = await createMiCorreoClient(config,transport,now).quote(input);
  assert.equal(quote.rates.length,1); assert.equal(quote.rates[0].deliveryTimeMax,3);
  for (const changed of [{ ...payload,customerId:"OTHER" },{ ...payload,dimensions:{ ...payload.dimensions,weight:100 } },{ ...payload,dimensions:undefined }])
    await assert.rejects(createMiCorreoClient(config,transportFor(changed),now).quote(input),errorCode("RESPONSE"));
});
test("sucursales usa GET con parámetros y descarta contactos privados y provincias ajenas", async () => {
  const agency = { code:"EXAMPLE",name:"Sucursal",manager:"PRIVATE_MANAGER",email:"private@example.test",phone:"PRIVATE_PHONE",status:"ACTIVE",
    services:{packageReception:true,pickupAvailability:false},location:{address:{streetName:"Calle",streetNumber:"123",locality:"Ciudad",postalCode:"1663",provinceCode:"B"}} };
  const client = createMiCorreoClient(config,transportFor([agency,{ ...agency,code:"OTHER",location:{address:{...agency.location.address,provinceCode:"C"}} }],async (url,init) => {
    assert.equal(init.method,"GET"); assert.equal(init.body,undefined); assert.equal(new URL(url).searchParams.get("provinceCode"),"B"); return json({});
  }),now);
  const agencies = await client.agencies("B"); assert.equal(agencies.length,1); assert.equal(agencies[0].address,"Calle 123");
  assert.equal(JSON.stringify(agencies).includes("PRIVATE_"),false);
});
test("seguimiento conserva GET con cuerpo según el PDF y no expone firmas ni fechas reinterpretadas", async () => {
  const payload=[{trackingNumber:"EXAMPLE-ONLY",events:[{event:"En camino",date:"27-12-2026 12:00",branch:"Sucursal",status:"",sign:"PRIVATE_SIGNATURE"}]}];
  const client=createMiCorreoClient(config,transportFor(payload,async (url,init) => {
    assert.ok(url.endsWith("/shipping/tracking")); assert.equal(init.method,"GET"); assert.deepEqual(JSON.parse(String(init.body)),{shippingId:"EXAMPLE-ONLY"}); return json({});
  }),now);
  const result=await client.tracking("example-only"); assert.equal(result[0].events[0].date,"27-12-2026 12:00"); assert.equal(JSON.stringify(result).includes("PRIVATE_SIGNATURE"),false);
  await assert.rejects(createMiCorreoClient(config,transportFor([{...payload[0],trackingNumber:"ANOTHER"}]),now).tracking("EXAMPLE-ONLY"),errorCode("RESPONSE"));
});
test("apilamiento valida la correlación y no acepta perder peso de los productos", async () => {
  const dimensions={weight:850,height:20,width:30,length:40,quantity:0,locationId:null};
  assert.equal((await createMiCorreoClient(config,transportFor([{id:1,dimensions}]),now).calculatePackage(miCorreoExampleInput)).dimensions.weight,850);
  await assert.rejects(createMiCorreoClient(config,transportFor([{id:2,dimensions}]),now).calculatePackage(miCorreoExampleInput),errorCode("RESPONSE"));
  await assert.rejects(createMiCorreoClient(config,transportFor([{id:1,dimensions:{...dimensions,weight:1}}]),now).calculatePackage(miCorreoExampleInput),errorCode("RESPONSE"));
});
test("validación de cuenta utiliza el contrato documentado y los errores no filtran contraseñas", async () => {
  const client=createMiCorreoClient(config,transportFor({customerId:"0090000001"},async (url,init) => {
    assert.ok(url.endsWith("/users/validate")); assert.equal(init.method,"POST"); assert.deepEqual(JSON.parse(String(init.body)),{email:"operator@example.test",password:"EXAMPLE_ONLY_NOT_A_PASSWORD"}); return json({});
  }),now);
  assert.equal((await client.validateAccount({email:"operator@example.test",password:"EXAMPLE_ONLY_NOT_A_PASSWORD"})).customerId,"0090000001");
  await assert.rejects(client.validateAccount({email:"bad",password:"PRIVATE_VALUE"}),(error:unknown) => errorCode("INPUT")(error) && !String(error).includes("PRIVATE_VALUE"));
});
