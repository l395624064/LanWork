'use strict';
// An offline worker for testing the desktop protocol. Keep stdout for JSON.
const {json} = require('node:stream/consumers');
json(process.stdin).then(({schema,operationId,task})=>{
  if (schema!=='lanwork.agent/1') throw Error('Unexpected schema');
  const text = task.body.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
  console.log(JSON.stringify({taskId:task.id,operationId,text:'共 '+text.length+' 行。首行 '+text[0]}));
}).catch(()=>{process.exitCode=1;});
