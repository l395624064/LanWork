'use strict';
module.exports = {
  protocol:'lanwork.community/1',
  ...require('./group.cjs'),
  ...require('./member.cjs'),
  listen:require('./http.cjs').listen,
  ...require('./queue.cjs'),
  checkAdapter:require('./adapter.cjs').checkAdapter
};
