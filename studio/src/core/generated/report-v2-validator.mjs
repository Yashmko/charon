// GENERATED from docs/report-v2.schema.json. Run npm run generate:validator to refresh.
"use strict";
export const validate = validate20;
export default validate20;
const schema31 = {"$schema":"https://json-schema.org/draft/2020-12/schema","title":"Charon report v2","type":"object","required":["schema_version","mode","finding_count","findings","ownership"],"properties":{"schema_version":{"const":"2"},"mode":{"enum":["deterministic","enriched"]},"finding_count":{"type":"integer","minimum":0},"findings":{"type":"array","items":{"$ref":"#/$defs/finding"}},"ownership":{"type":"array","items":{"$ref":"#/$defs/ownership"}},"policy_declarations":{"type":"array","items":{"$ref":"#/$defs/policy"}}},"$defs":{"fact":{"type":"object","required":["name","value","source"],"properties":{"name":{"type":"string"},"value":{"type":"string"},"source":{"type":"string"}}},"difference":{"type":"object","required":["location","baseline_value","other_value"],"properties":{"location":{"type":"string"},"baseline_value":{"type":["string","null"]},"other_value":{"type":["string","null"]}}},"trace":{"type":"object","required":["evidence_ids","comparison_ids","replay_request_ids","replay_result_ids","captured_exchange_ids"],"properties":{"evidence_ids":{"type":"array","items":{"type":"string"}},"comparison_ids":{"type":"array","items":{"type":"string"}},"replay_request_ids":{"type":"array","items":{"type":"string"}},"replay_result_ids":{"type":"array","items":{"type":"string"}},"captured_exchange_ids":{"type":"array","items":{"type":"string"}}}},"annotation":{"type":"object","required":["target_ref","kind","content","disagrees_with_evidence"],"properties":{"target_ref":{"type":"string"},"kind":{"type":"string"},"content":{"type":"string"},"disagrees_with_evidence":{"type":"boolean"}}},"finding":{"type":"object","required":["finding_id","rule_id","classification","classification_scope","title","severity","summary","confidence","observed_facts","derived_facts","field_differences","trace"],"properties":{"finding_id":{"type":"string"},"rule_id":{"type":"string"},"classification":{"type":"string"},"classification_scope":{"type":"string"},"owasp_class":{"type":"string"},"title":{"type":"string"},"severity":{"type":"string"},"summary":{"type":"string"},"confidence":{"type":"number"},"observed_facts":{"type":"array","items":{"$ref":"#/$defs/fact"}},"derived_facts":{"type":"array","items":{"$ref":"#/$defs/fact"}},"field_differences":{"type":"array","items":{"$ref":"#/$defs/difference"}},"trace":{"$ref":"#/$defs/trace"},"annotations":{"type":"array","items":{"$ref":"#/$defs/annotation"}}}},"policy":{"type":"object","required":["method","path","policy_path","access","description","status","allowed_roles","matched_exchange_ids","suppressed_findings"],"properties":{"method":{"type":"string"},"path":{"type":"string"},"policy_path":{"type":"string"},"access":{"type":"string"},"description":{"type":"string"},"status":{"const":"policy-declared"},"allowed_roles":{"type":"array","items":{"type":"string"}},"matched_exchange_ids":{"type":"array","items":{"type":"string"}},"suppressed_findings":{"type":"array","items":{"type":"object","required":["finding_id","rule_id","classification","classification_scope"],"properties":{"finding_id":{"type":"string"},"rule_id":{"type":"string"},"classification":{"type":"string"},"classification_scope":{"type":"string"},"owasp_class":{"type":"string"}}}}}},"ownership":{"type":"object","required":["url","owning_account","source_field","confidence"],"properties":{"url":{"type":"string"},"owning_account":{"type":"string"},"source_field":{"type":"string"},"confidence":{"type":"number"}}}}};
const schema38 = {"type":"object","required":["url","owning_account","source_field","confidence"],"properties":{"url":{"type":"string"},"owning_account":{"type":"string"},"source_field":{"type":"string"},"confidence":{"type":"number"}}};
const schema39 = {"type":"object","required":["method","path","policy_path","access","description","status","allowed_roles","matched_exchange_ids","suppressed_findings"],"properties":{"method":{"type":"string"},"path":{"type":"string"},"policy_path":{"type":"string"},"access":{"type":"string"},"description":{"type":"string"},"status":{"const":"policy-declared"},"allowed_roles":{"type":"array","items":{"type":"string"}},"matched_exchange_ids":{"type":"array","items":{"type":"string"}},"suppressed_findings":{"type":"array","items":{"type":"object","required":["finding_id","rule_id","classification","classification_scope"],"properties":{"finding_id":{"type":"string"},"rule_id":{"type":"string"},"classification":{"type":"string"},"classification_scope":{"type":"string"},"owasp_class":{"type":"string"}}}}}};
const schema32 = {"type":"object","required":["finding_id","rule_id","classification","classification_scope","title","severity","summary","confidence","observed_facts","derived_facts","field_differences","trace"],"properties":{"finding_id":{"type":"string"},"rule_id":{"type":"string"},"classification":{"type":"string"},"classification_scope":{"type":"string"},"owasp_class":{"type":"string"},"title":{"type":"string"},"severity":{"type":"string"},"summary":{"type":"string"},"confidence":{"type":"number"},"observed_facts":{"type":"array","items":{"$ref":"#/$defs/fact"}},"derived_facts":{"type":"array","items":{"$ref":"#/$defs/fact"}},"field_differences":{"type":"array","items":{"$ref":"#/$defs/difference"}},"trace":{"$ref":"#/$defs/trace"},"annotations":{"type":"array","items":{"$ref":"#/$defs/annotation"}}}};
const schema33 = {"type":"object","required":["name","value","source"],"properties":{"name":{"type":"string"},"value":{"type":"string"},"source":{"type":"string"}}};
const schema35 = {"type":"object","required":["location","baseline_value","other_value"],"properties":{"location":{"type":"string"},"baseline_value":{"type":["string","null"]},"other_value":{"type":["string","null"]}}};
const schema36 = {"type":"object","required":["evidence_ids","comparison_ids","replay_request_ids","replay_result_ids","captured_exchange_ids"],"properties":{"evidence_ids":{"type":"array","items":{"type":"string"}},"comparison_ids":{"type":"array","items":{"type":"string"}},"replay_request_ids":{"type":"array","items":{"type":"string"}},"replay_result_ids":{"type":"array","items":{"type":"string"}},"captured_exchange_ids":{"type":"array","items":{"type":"string"}}}};
const schema37 = {"type":"object","required":["target_ref","kind","content","disagrees_with_evidence"],"properties":{"target_ref":{"type":"string"},"kind":{"type":"string"},"content":{"type":"string"},"disagrees_with_evidence":{"type":"boolean"}}};

function validate21(data, {instancePath="", parentData, parentDataProperty, rootData=data, dynamicAnchors={}}={}){
let vErrors = null;
let errors = 0;
const evaluated0 = validate21.evaluated;
if(evaluated0.dynamicProps){
evaluated0.props = undefined;
}
if(evaluated0.dynamicItems){
evaluated0.items = undefined;
}
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.finding_id === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "finding_id"},message:"must have required property '"+"finding_id"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.rule_id === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "rule_id"},message:"must have required property '"+"rule_id"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.classification === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "classification"},message:"must have required property '"+"classification"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
if(data.classification_scope === undefined){
const err3 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "classification_scope"},message:"must have required property '"+"classification_scope"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
if(data.title === undefined){
const err4 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "title"},message:"must have required property '"+"title"+"'"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
if(data.severity === undefined){
const err5 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "severity"},message:"must have required property '"+"severity"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
if(data.summary === undefined){
const err6 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "summary"},message:"must have required property '"+"summary"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
if(data.confidence === undefined){
const err7 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "confidence"},message:"must have required property '"+"confidence"+"'"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
if(data.observed_facts === undefined){
const err8 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "observed_facts"},message:"must have required property '"+"observed_facts"+"'"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
if(data.derived_facts === undefined){
const err9 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "derived_facts"},message:"must have required property '"+"derived_facts"+"'"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
if(data.field_differences === undefined){
const err10 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "field_differences"},message:"must have required property '"+"field_differences"+"'"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
if(data.trace === undefined){
const err11 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "trace"},message:"must have required property '"+"trace"+"'"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
if(data.finding_id !== undefined){
if(typeof data.finding_id !== "string"){
const err12 = {instancePath:instancePath+"/finding_id",schemaPath:"#/properties/finding_id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
if(data.rule_id !== undefined){
if(typeof data.rule_id !== "string"){
const err13 = {instancePath:instancePath+"/rule_id",schemaPath:"#/properties/rule_id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data.classification !== undefined){
if(typeof data.classification !== "string"){
const err14 = {instancePath:instancePath+"/classification",schemaPath:"#/properties/classification/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data.classification_scope !== undefined){
if(typeof data.classification_scope !== "string"){
const err15 = {instancePath:instancePath+"/classification_scope",schemaPath:"#/properties/classification_scope/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
if(data.owasp_class !== undefined){
if(typeof data.owasp_class !== "string"){
const err16 = {instancePath:instancePath+"/owasp_class",schemaPath:"#/properties/owasp_class/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
if(data.title !== undefined){
if(typeof data.title !== "string"){
const err17 = {instancePath:instancePath+"/title",schemaPath:"#/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
if(data.severity !== undefined){
if(typeof data.severity !== "string"){
const err18 = {instancePath:instancePath+"/severity",schemaPath:"#/properties/severity/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
if(data.summary !== undefined){
if(typeof data.summary !== "string"){
const err19 = {instancePath:instancePath+"/summary",schemaPath:"#/properties/summary/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
if(data.confidence !== undefined){
let data8 = data.confidence;
if(!((typeof data8 == "number") && (isFinite(data8)))){
const err20 = {instancePath:instancePath+"/confidence",schemaPath:"#/properties/confidence/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
if(data.observed_facts !== undefined){
let data9 = data.observed_facts;
if(Array.isArray(data9)){
const len0 = data9.length;
for(let i0=0; i0<len0; i0++){
let data10 = data9[i0];
if(data10 && typeof data10 == "object" && !Array.isArray(data10)){
if(data10.name === undefined){
const err21 = {instancePath:instancePath+"/observed_facts/" + i0,schemaPath:"#/$defs/fact/required",keyword:"required",params:{missingProperty: "name"},message:"must have required property '"+"name"+"'"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
if(data10.value === undefined){
const err22 = {instancePath:instancePath+"/observed_facts/" + i0,schemaPath:"#/$defs/fact/required",keyword:"required",params:{missingProperty: "value"},message:"must have required property '"+"value"+"'"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
if(data10.source === undefined){
const err23 = {instancePath:instancePath+"/observed_facts/" + i0,schemaPath:"#/$defs/fact/required",keyword:"required",params:{missingProperty: "source"},message:"must have required property '"+"source"+"'"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
if(data10.name !== undefined){
if(typeof data10.name !== "string"){
const err24 = {instancePath:instancePath+"/observed_facts/" + i0+"/name",schemaPath:"#/$defs/fact/properties/name/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
if(data10.value !== undefined){
if(typeof data10.value !== "string"){
const err25 = {instancePath:instancePath+"/observed_facts/" + i0+"/value",schemaPath:"#/$defs/fact/properties/value/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
if(data10.source !== undefined){
if(typeof data10.source !== "string"){
const err26 = {instancePath:instancePath+"/observed_facts/" + i0+"/source",schemaPath:"#/$defs/fact/properties/source/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
}
else {
const err27 = {instancePath:instancePath+"/observed_facts/" + i0,schemaPath:"#/$defs/fact/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
}
else {
const err28 = {instancePath:instancePath+"/observed_facts",schemaPath:"#/properties/observed_facts/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
if(data.derived_facts !== undefined){
let data14 = data.derived_facts;
if(Array.isArray(data14)){
const len1 = data14.length;
for(let i1=0; i1<len1; i1++){
let data15 = data14[i1];
if(data15 && typeof data15 == "object" && !Array.isArray(data15)){
if(data15.name === undefined){
const err29 = {instancePath:instancePath+"/derived_facts/" + i1,schemaPath:"#/$defs/fact/required",keyword:"required",params:{missingProperty: "name"},message:"must have required property '"+"name"+"'"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
if(data15.value === undefined){
const err30 = {instancePath:instancePath+"/derived_facts/" + i1,schemaPath:"#/$defs/fact/required",keyword:"required",params:{missingProperty: "value"},message:"must have required property '"+"value"+"'"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
if(data15.source === undefined){
const err31 = {instancePath:instancePath+"/derived_facts/" + i1,schemaPath:"#/$defs/fact/required",keyword:"required",params:{missingProperty: "source"},message:"must have required property '"+"source"+"'"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
if(data15.name !== undefined){
if(typeof data15.name !== "string"){
const err32 = {instancePath:instancePath+"/derived_facts/" + i1+"/name",schemaPath:"#/$defs/fact/properties/name/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
if(data15.value !== undefined){
if(typeof data15.value !== "string"){
const err33 = {instancePath:instancePath+"/derived_facts/" + i1+"/value",schemaPath:"#/$defs/fact/properties/value/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
if(data15.source !== undefined){
if(typeof data15.source !== "string"){
const err34 = {instancePath:instancePath+"/derived_facts/" + i1+"/source",schemaPath:"#/$defs/fact/properties/source/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
}
else {
const err35 = {instancePath:instancePath+"/derived_facts/" + i1,schemaPath:"#/$defs/fact/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
}
else {
const err36 = {instancePath:instancePath+"/derived_facts",schemaPath:"#/properties/derived_facts/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
}
if(data.field_differences !== undefined){
let data19 = data.field_differences;
if(Array.isArray(data19)){
const len2 = data19.length;
for(let i2=0; i2<len2; i2++){
let data20 = data19[i2];
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
if(data20.location === undefined){
const err37 = {instancePath:instancePath+"/field_differences/" + i2,schemaPath:"#/$defs/difference/required",keyword:"required",params:{missingProperty: "location"},message:"must have required property '"+"location"+"'"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
if(data20.baseline_value === undefined){
const err38 = {instancePath:instancePath+"/field_differences/" + i2,schemaPath:"#/$defs/difference/required",keyword:"required",params:{missingProperty: "baseline_value"},message:"must have required property '"+"baseline_value"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
if(data20.other_value === undefined){
const err39 = {instancePath:instancePath+"/field_differences/" + i2,schemaPath:"#/$defs/difference/required",keyword:"required",params:{missingProperty: "other_value"},message:"must have required property '"+"other_value"+"'"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
if(data20.location !== undefined){
if(typeof data20.location !== "string"){
const err40 = {instancePath:instancePath+"/field_differences/" + i2+"/location",schemaPath:"#/$defs/difference/properties/location/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data20.baseline_value !== undefined){
let data22 = data20.baseline_value;
if((typeof data22 !== "string") && (data22 !== null)){
const err41 = {instancePath:instancePath+"/field_differences/" + i2+"/baseline_value",schemaPath:"#/$defs/difference/properties/baseline_value/type",keyword:"type",params:{type: schema35.properties.baseline_value.type},message:"must be string,null"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data20.other_value !== undefined){
let data23 = data20.other_value;
if((typeof data23 !== "string") && (data23 !== null)){
const err42 = {instancePath:instancePath+"/field_differences/" + i2+"/other_value",schemaPath:"#/$defs/difference/properties/other_value/type",keyword:"type",params:{type: schema35.properties.other_value.type},message:"must be string,null"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
}
else {
const err43 = {instancePath:instancePath+"/field_differences/" + i2,schemaPath:"#/$defs/difference/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
}
else {
const err44 = {instancePath:instancePath+"/field_differences",schemaPath:"#/properties/field_differences/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
if(data.trace !== undefined){
let data24 = data.trace;
if(data24 && typeof data24 == "object" && !Array.isArray(data24)){
if(data24.evidence_ids === undefined){
const err45 = {instancePath:instancePath+"/trace",schemaPath:"#/$defs/trace/required",keyword:"required",params:{missingProperty: "evidence_ids"},message:"must have required property '"+"evidence_ids"+"'"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
if(data24.comparison_ids === undefined){
const err46 = {instancePath:instancePath+"/trace",schemaPath:"#/$defs/trace/required",keyword:"required",params:{missingProperty: "comparison_ids"},message:"must have required property '"+"comparison_ids"+"'"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
if(data24.replay_request_ids === undefined){
const err47 = {instancePath:instancePath+"/trace",schemaPath:"#/$defs/trace/required",keyword:"required",params:{missingProperty: "replay_request_ids"},message:"must have required property '"+"replay_request_ids"+"'"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
if(data24.replay_result_ids === undefined){
const err48 = {instancePath:instancePath+"/trace",schemaPath:"#/$defs/trace/required",keyword:"required",params:{missingProperty: "replay_result_ids"},message:"must have required property '"+"replay_result_ids"+"'"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
if(data24.captured_exchange_ids === undefined){
const err49 = {instancePath:instancePath+"/trace",schemaPath:"#/$defs/trace/required",keyword:"required",params:{missingProperty: "captured_exchange_ids"},message:"must have required property '"+"captured_exchange_ids"+"'"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
if(data24.evidence_ids !== undefined){
let data25 = data24.evidence_ids;
if(Array.isArray(data25)){
const len3 = data25.length;
for(let i3=0; i3<len3; i3++){
if(typeof data25[i3] !== "string"){
const err50 = {instancePath:instancePath+"/trace/evidence_ids/" + i3,schemaPath:"#/$defs/trace/properties/evidence_ids/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
}
else {
const err51 = {instancePath:instancePath+"/trace/evidence_ids",schemaPath:"#/$defs/trace/properties/evidence_ids/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
}
if(data24.comparison_ids !== undefined){
let data27 = data24.comparison_ids;
if(Array.isArray(data27)){
const len4 = data27.length;
for(let i4=0; i4<len4; i4++){
if(typeof data27[i4] !== "string"){
const err52 = {instancePath:instancePath+"/trace/comparison_ids/" + i4,schemaPath:"#/$defs/trace/properties/comparison_ids/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
}
else {
const err53 = {instancePath:instancePath+"/trace/comparison_ids",schemaPath:"#/$defs/trace/properties/comparison_ids/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
if(data24.replay_request_ids !== undefined){
let data29 = data24.replay_request_ids;
if(Array.isArray(data29)){
const len5 = data29.length;
for(let i5=0; i5<len5; i5++){
if(typeof data29[i5] !== "string"){
const err54 = {instancePath:instancePath+"/trace/replay_request_ids/" + i5,schemaPath:"#/$defs/trace/properties/replay_request_ids/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
}
}
else {
const err55 = {instancePath:instancePath+"/trace/replay_request_ids",schemaPath:"#/$defs/trace/properties/replay_request_ids/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
}
if(data24.replay_result_ids !== undefined){
let data31 = data24.replay_result_ids;
if(Array.isArray(data31)){
const len6 = data31.length;
for(let i6=0; i6<len6; i6++){
if(typeof data31[i6] !== "string"){
const err56 = {instancePath:instancePath+"/trace/replay_result_ids/" + i6,schemaPath:"#/$defs/trace/properties/replay_result_ids/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
}
}
else {
const err57 = {instancePath:instancePath+"/trace/replay_result_ids",schemaPath:"#/$defs/trace/properties/replay_result_ids/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
if(data24.captured_exchange_ids !== undefined){
let data33 = data24.captured_exchange_ids;
if(Array.isArray(data33)){
const len7 = data33.length;
for(let i7=0; i7<len7; i7++){
if(typeof data33[i7] !== "string"){
const err58 = {instancePath:instancePath+"/trace/captured_exchange_ids/" + i7,schemaPath:"#/$defs/trace/properties/captured_exchange_ids/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
}
else {
const err59 = {instancePath:instancePath+"/trace/captured_exchange_ids",schemaPath:"#/$defs/trace/properties/captured_exchange_ids/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
}
else {
const err60 = {instancePath:instancePath+"/trace",schemaPath:"#/$defs/trace/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
}
if(data.annotations !== undefined){
let data35 = data.annotations;
if(Array.isArray(data35)){
const len8 = data35.length;
for(let i8=0; i8<len8; i8++){
let data36 = data35[i8];
if(data36 && typeof data36 == "object" && !Array.isArray(data36)){
if(data36.target_ref === undefined){
const err61 = {instancePath:instancePath+"/annotations/" + i8,schemaPath:"#/$defs/annotation/required",keyword:"required",params:{missingProperty: "target_ref"},message:"must have required property '"+"target_ref"+"'"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
if(data36.kind === undefined){
const err62 = {instancePath:instancePath+"/annotations/" + i8,schemaPath:"#/$defs/annotation/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
if(data36.content === undefined){
const err63 = {instancePath:instancePath+"/annotations/" + i8,schemaPath:"#/$defs/annotation/required",keyword:"required",params:{missingProperty: "content"},message:"must have required property '"+"content"+"'"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
if(data36.disagrees_with_evidence === undefined){
const err64 = {instancePath:instancePath+"/annotations/" + i8,schemaPath:"#/$defs/annotation/required",keyword:"required",params:{missingProperty: "disagrees_with_evidence"},message:"must have required property '"+"disagrees_with_evidence"+"'"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
if(data36.target_ref !== undefined){
if(typeof data36.target_ref !== "string"){
const err65 = {instancePath:instancePath+"/annotations/" + i8+"/target_ref",schemaPath:"#/$defs/annotation/properties/target_ref/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
}
if(data36.kind !== undefined){
if(typeof data36.kind !== "string"){
const err66 = {instancePath:instancePath+"/annotations/" + i8+"/kind",schemaPath:"#/$defs/annotation/properties/kind/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
}
if(data36.content !== undefined){
if(typeof data36.content !== "string"){
const err67 = {instancePath:instancePath+"/annotations/" + i8+"/content",schemaPath:"#/$defs/annotation/properties/content/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
}
if(data36.disagrees_with_evidence !== undefined){
if(typeof data36.disagrees_with_evidence !== "boolean"){
const err68 = {instancePath:instancePath+"/annotations/" + i8+"/disagrees_with_evidence",schemaPath:"#/$defs/annotation/properties/disagrees_with_evidence/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
}
}
else {
const err69 = {instancePath:instancePath+"/annotations/" + i8,schemaPath:"#/$defs/annotation/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
}
}
else {
const err70 = {instancePath:instancePath+"/annotations",schemaPath:"#/properties/annotations/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
}
else {
const err71 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
validate21.errors = vErrors;
return errors === 0;
}
validate21.evaluated = {"props":{"finding_id":true,"rule_id":true,"classification":true,"classification_scope":true,"owasp_class":true,"title":true,"severity":true,"summary":true,"confidence":true,"observed_facts":true,"derived_facts":true,"field_differences":true,"trace":true,"annotations":true},"dynamicProps":false,"dynamicItems":false};


function validate20(data, {instancePath="", parentData, parentDataProperty, rootData=data, dynamicAnchors={}}={}){
let vErrors = null;
let errors = 0;
const evaluated0 = validate20.evaluated;
if(evaluated0.dynamicProps){
evaluated0.props = undefined;
}
if(evaluated0.dynamicItems){
evaluated0.items = undefined;
}
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.schema_version === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "schema_version"},message:"must have required property '"+"schema_version"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.mode === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "mode"},message:"must have required property '"+"mode"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.finding_count === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "finding_count"},message:"must have required property '"+"finding_count"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
if(data.findings === undefined){
const err3 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "findings"},message:"must have required property '"+"findings"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
if(data.ownership === undefined){
const err4 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "ownership"},message:"must have required property '"+"ownership"+"'"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
if(data.schema_version !== undefined){
if("2" !== data.schema_version){
const err5 = {instancePath:instancePath+"/schema_version",schemaPath:"#/properties/schema_version/const",keyword:"const",params:{allowedValue: "2"},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
if(data.mode !== undefined){
let data1 = data.mode;
if(!((data1 === "deterministic") || (data1 === "enriched"))){
const err6 = {instancePath:instancePath+"/mode",schemaPath:"#/properties/mode/enum",keyword:"enum",params:{allowedValues: schema31.properties.mode.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
}
if(data.finding_count !== undefined){
let data2 = data.finding_count;
if(!(((typeof data2 == "number") && (!(data2 % 1) && !isNaN(data2))) && (isFinite(data2)))){
const err7 = {instancePath:instancePath+"/finding_count",schemaPath:"#/properties/finding_count/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
if((typeof data2 == "number") && (isFinite(data2))){
if(data2 < 0 || isNaN(data2)){
const err8 = {instancePath:instancePath+"/finding_count",schemaPath:"#/properties/finding_count/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
}
if(data.findings !== undefined){
let data3 = data.findings;
if(Array.isArray(data3)){
const len0 = data3.length;
for(let i0=0; i0<len0; i0++){
if(!(validate21(data3[i0], {instancePath:instancePath+"/findings/" + i0,parentData:data3,parentDataProperty:i0,rootData,dynamicAnchors}))){
vErrors = vErrors === null ? validate21.errors : vErrors.concat(validate21.errors);
errors = vErrors.length;
}
}
}
else {
const err9 = {instancePath:instancePath+"/findings",schemaPath:"#/properties/findings/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
if(data.ownership !== undefined){
let data5 = data.ownership;
if(Array.isArray(data5)){
const len1 = data5.length;
for(let i1=0; i1<len1; i1++){
let data6 = data5[i1];
if(data6 && typeof data6 == "object" && !Array.isArray(data6)){
if(data6.url === undefined){
const err10 = {instancePath:instancePath+"/ownership/" + i1,schemaPath:"#/$defs/ownership/required",keyword:"required",params:{missingProperty: "url"},message:"must have required property '"+"url"+"'"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
if(data6.owning_account === undefined){
const err11 = {instancePath:instancePath+"/ownership/" + i1,schemaPath:"#/$defs/ownership/required",keyword:"required",params:{missingProperty: "owning_account"},message:"must have required property '"+"owning_account"+"'"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
if(data6.source_field === undefined){
const err12 = {instancePath:instancePath+"/ownership/" + i1,schemaPath:"#/$defs/ownership/required",keyword:"required",params:{missingProperty: "source_field"},message:"must have required property '"+"source_field"+"'"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
if(data6.confidence === undefined){
const err13 = {instancePath:instancePath+"/ownership/" + i1,schemaPath:"#/$defs/ownership/required",keyword:"required",params:{missingProperty: "confidence"},message:"must have required property '"+"confidence"+"'"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
if(data6.url !== undefined){
if(typeof data6.url !== "string"){
const err14 = {instancePath:instancePath+"/ownership/" + i1+"/url",schemaPath:"#/$defs/ownership/properties/url/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
if(data6.owning_account !== undefined){
if(typeof data6.owning_account !== "string"){
const err15 = {instancePath:instancePath+"/ownership/" + i1+"/owning_account",schemaPath:"#/$defs/ownership/properties/owning_account/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
if(data6.source_field !== undefined){
if(typeof data6.source_field !== "string"){
const err16 = {instancePath:instancePath+"/ownership/" + i1+"/source_field",schemaPath:"#/$defs/ownership/properties/source_field/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
}
if(data6.confidence !== undefined){
let data10 = data6.confidence;
if(!((typeof data10 == "number") && (isFinite(data10)))){
const err17 = {instancePath:instancePath+"/ownership/" + i1+"/confidence",schemaPath:"#/$defs/ownership/properties/confidence/type",keyword:"type",params:{type: "number"},message:"must be number"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
}
else {
const err18 = {instancePath:instancePath+"/ownership/" + i1,schemaPath:"#/$defs/ownership/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
}
else {
const err19 = {instancePath:instancePath+"/ownership",schemaPath:"#/properties/ownership/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
if(data.policy_declarations !== undefined){
let data11 = data.policy_declarations;
if(Array.isArray(data11)){
const len2 = data11.length;
for(let i2=0; i2<len2; i2++){
let data12 = data11[i2];
if(data12 && typeof data12 == "object" && !Array.isArray(data12)){
if(data12.method === undefined){
const err20 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/required",keyword:"required",params:{missingProperty: "method"},message:"must have required property '"+"method"+"'"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
if(data12.path === undefined){
const err21 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/required",keyword:"required",params:{missingProperty: "path"},message:"must have required property '"+"path"+"'"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
if(data12.policy_path === undefined){
const err22 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/required",keyword:"required",params:{missingProperty: "policy_path"},message:"must have required property '"+"policy_path"+"'"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
if(data12.access === undefined){
const err23 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/required",keyword:"required",params:{missingProperty: "access"},message:"must have required property '"+"access"+"'"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
if(data12.description === undefined){
const err24 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/required",keyword:"required",params:{missingProperty: "description"},message:"must have required property '"+"description"+"'"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
if(data12.status === undefined){
const err25 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/required",keyword:"required",params:{missingProperty: "status"},message:"must have required property '"+"status"+"'"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
if(data12.allowed_roles === undefined){
const err26 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/required",keyword:"required",params:{missingProperty: "allowed_roles"},message:"must have required property '"+"allowed_roles"+"'"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
if(data12.matched_exchange_ids === undefined){
const err27 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/required",keyword:"required",params:{missingProperty: "matched_exchange_ids"},message:"must have required property '"+"matched_exchange_ids"+"'"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
if(data12.suppressed_findings === undefined){
const err28 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/required",keyword:"required",params:{missingProperty: "suppressed_findings"},message:"must have required property '"+"suppressed_findings"+"'"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
if(data12.method !== undefined){
if(typeof data12.method !== "string"){
const err29 = {instancePath:instancePath+"/policy_declarations/" + i2+"/method",schemaPath:"#/$defs/policy/properties/method/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
if(data12.path !== undefined){
if(typeof data12.path !== "string"){
const err30 = {instancePath:instancePath+"/policy_declarations/" + i2+"/path",schemaPath:"#/$defs/policy/properties/path/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
if(data12.policy_path !== undefined){
if(typeof data12.policy_path !== "string"){
const err31 = {instancePath:instancePath+"/policy_declarations/" + i2+"/policy_path",schemaPath:"#/$defs/policy/properties/policy_path/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
if(data12.access !== undefined){
if(typeof data12.access !== "string"){
const err32 = {instancePath:instancePath+"/policy_declarations/" + i2+"/access",schemaPath:"#/$defs/policy/properties/access/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
if(data12.description !== undefined){
if(typeof data12.description !== "string"){
const err33 = {instancePath:instancePath+"/policy_declarations/" + i2+"/description",schemaPath:"#/$defs/policy/properties/description/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
if(data12.status !== undefined){
if("policy-declared" !== data12.status){
const err34 = {instancePath:instancePath+"/policy_declarations/" + i2+"/status",schemaPath:"#/$defs/policy/properties/status/const",keyword:"const",params:{allowedValue: "policy-declared"},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
if(data12.allowed_roles !== undefined){
let data19 = data12.allowed_roles;
if(Array.isArray(data19)){
const len3 = data19.length;
for(let i3=0; i3<len3; i3++){
if(typeof data19[i3] !== "string"){
const err35 = {instancePath:instancePath+"/policy_declarations/" + i2+"/allowed_roles/" + i3,schemaPath:"#/$defs/policy/properties/allowed_roles/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
}
else {
const err36 = {instancePath:instancePath+"/policy_declarations/" + i2+"/allowed_roles",schemaPath:"#/$defs/policy/properties/allowed_roles/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
}
if(data12.matched_exchange_ids !== undefined){
let data21 = data12.matched_exchange_ids;
if(Array.isArray(data21)){
const len4 = data21.length;
for(let i4=0; i4<len4; i4++){
if(typeof data21[i4] !== "string"){
const err37 = {instancePath:instancePath+"/policy_declarations/" + i2+"/matched_exchange_ids/" + i4,schemaPath:"#/$defs/policy/properties/matched_exchange_ids/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
}
else {
const err38 = {instancePath:instancePath+"/policy_declarations/" + i2+"/matched_exchange_ids",schemaPath:"#/$defs/policy/properties/matched_exchange_ids/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
}
if(data12.suppressed_findings !== undefined){
let data23 = data12.suppressed_findings;
if(Array.isArray(data23)){
const len5 = data23.length;
for(let i5=0; i5<len5; i5++){
let data24 = data23[i5];
if(data24 && typeof data24 == "object" && !Array.isArray(data24)){
if(data24.finding_id === undefined){
const err39 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5,schemaPath:"#/$defs/policy/properties/suppressed_findings/items/required",keyword:"required",params:{missingProperty: "finding_id"},message:"must have required property '"+"finding_id"+"'"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
if(data24.rule_id === undefined){
const err40 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5,schemaPath:"#/$defs/policy/properties/suppressed_findings/items/required",keyword:"required",params:{missingProperty: "rule_id"},message:"must have required property '"+"rule_id"+"'"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
if(data24.classification === undefined){
const err41 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5,schemaPath:"#/$defs/policy/properties/suppressed_findings/items/required",keyword:"required",params:{missingProperty: "classification"},message:"must have required property '"+"classification"+"'"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
if(data24.classification_scope === undefined){
const err42 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5,schemaPath:"#/$defs/policy/properties/suppressed_findings/items/required",keyword:"required",params:{missingProperty: "classification_scope"},message:"must have required property '"+"classification_scope"+"'"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
if(data24.finding_id !== undefined){
if(typeof data24.finding_id !== "string"){
const err43 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5+"/finding_id",schemaPath:"#/$defs/policy/properties/suppressed_findings/items/properties/finding_id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
if(data24.rule_id !== undefined){
if(typeof data24.rule_id !== "string"){
const err44 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5+"/rule_id",schemaPath:"#/$defs/policy/properties/suppressed_findings/items/properties/rule_id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
if(data24.classification !== undefined){
if(typeof data24.classification !== "string"){
const err45 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5+"/classification",schemaPath:"#/$defs/policy/properties/suppressed_findings/items/properties/classification/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
if(data24.classification_scope !== undefined){
if(typeof data24.classification_scope !== "string"){
const err46 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5+"/classification_scope",schemaPath:"#/$defs/policy/properties/suppressed_findings/items/properties/classification_scope/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
if(data24.owasp_class !== undefined){
if(typeof data24.owasp_class !== "string"){
const err47 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5+"/owasp_class",schemaPath:"#/$defs/policy/properties/suppressed_findings/items/properties/owasp_class/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
}
else {
const err48 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings/" + i5,schemaPath:"#/$defs/policy/properties/suppressed_findings/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
}
else {
const err49 = {instancePath:instancePath+"/policy_declarations/" + i2+"/suppressed_findings",schemaPath:"#/$defs/policy/properties/suppressed_findings/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
}
else {
const err50 = {instancePath:instancePath+"/policy_declarations/" + i2,schemaPath:"#/$defs/policy/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
}
else {
const err51 = {instancePath:instancePath+"/policy_declarations",schemaPath:"#/properties/policy_declarations/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
}
}
else {
const err52 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
validate20.errors = vErrors;
return errors === 0;
}
validate20.evaluated = {"props":{"schema_version":true,"mode":true,"finding_count":true,"findings":true,"ownership":true,"policy_declarations":true},"dynamicProps":false,"dynamicItems":false};
