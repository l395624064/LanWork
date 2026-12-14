"use strict";
(() => {
 const list=[
  ["smile","微笑","🙂","lift"],["laugh","大笑","😂","bounce"],["grin","得意地笑","😁","sway"],
  ["wink","眨眼","😉","tilt"],["think","思考","🤔","tilt"],["focus","专注","🧐","pulse"],
  ["calm","平静","😌","breathe"],["curious","好奇","👀","sway"],["surprise","吃惊","😮","pop"],
  ["wow","惊叹","🤯","pop"],["shy","害羞","🫣","tilt"],["proud","自豪","😎","lift"],
  ["cheer","加油","🙌","lift"],["clap","鼓掌","👏","bounce"],["thanks","感谢","🙏","breathe"],
  ["respect","致敬","🫡","tilt"],["nervous","紧张","😬","shake"],["sad","难过","😢","drop"],
  ["tired","疲惫","🥱","drop"],["confused","困惑","😵‍💫","sway"]
 ].map(([id,label,emoji,motion])=>Object.freeze({id,label,emoji,motion}));
 const entries=new Map(list.map(item=>[item.id,item]));
 const catalog=Object.freeze({list:Object.freeze(list),get:id=>entries.get(id)});
 if(typeof module!=="undefined"&&module.exports)module.exports=catalog;
 else globalThis.LanWorkGameReactions=catalog;
})();
