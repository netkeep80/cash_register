'use strict';
/** Pure import stage. Runtime documents only contain source records and stable dictionary IDs. */
const fs=require('node:fs'),path=require('node:path');
const {parseJson}=require('./platform.cjs').db;
function loadFixture(file){
 file=path.resolve(file);
 // JSON.parse may round a decimal numeric literal before handing it to us.
 // Only syntactically integral Number tokens or original decimal strings are accepted.
 const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(fs.readFileSync(file));parseJson(text);
 return JSON.parse(text,(key,value,context)=>{
  if(key==='amount'&&typeof value==='number'&&(!context?.source||!/^(-?)(0|[1-9]\d*)$/.test(context.source)))throw Error('Дробная сумма источника должна быть точной десятичной строкой');
  return value;
 });
}
// Numeric sources are accepted only as exact integer rubles. Fractional sources must supply original decimal text.
module.exports={...require('./import-model.js'),loadFixture};
