'use strict';
class BridgeError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    if (code) this.code = code;
  }
}
class Conflict extends Error {}
function repoName(value) {
  if(typeof value !== 'string' || !/^lan\/[a-z0-9][a-z0-9-]{0,70}$/.test(value))
    throw new BridgeError(400,'群组代号必须使用 lan/ 前缀');
  return value;
}
module.exports = { BridgeError, Conflict, ROOT:'LanWork', repoName };
