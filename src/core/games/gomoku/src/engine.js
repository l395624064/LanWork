"use strict";
(() => {
  const node = typeof module !== "undefined" && module.exports;
  const reactions = node ? require("./game-reactions.js") : globalThis.LanWorkGameReactions;
  const roles=node?require("../permissions.json").roles:null;
  function refuse(status, message) {
    throw Object.assign(new Error(message), {status});
  }
  function available(group) {
    return group.kind === "game" && group.gameId === "gomoku" && group.gameVersion === 1;
  }
  function newRound(round = 1, phase = "idle") {
    return {round, phase, revision:0, black:null, white:null, players:{}, moves:[], result:null,
      winning:[], votes:[], spectators:{}, presence:{}, events:[], socialRevision:0};
  }
  function view(saved) {
    if (!saved) return newRound();
    if (saved.phase) return saved;
    // Existing games already under way continue with the same seats, moves and version.
    const phase = saved.result ? "finished" : saved.black && saved.white ? "playing" :
      saved.black || saved.white ? "ready" : "idle";
    return {...newRound(saved.round, phase), ...saved, players:{black:saved.black, white:saved.white}};
  }
  function winningRun(moves) {
    const last = moves.at(-1);
    const x = last.charCodeAt(0)-65, y = Number(last.slice(1))-1;
    const stones = new Set(moves.filter((_,i) => i%2 === (moves.length-1)%2));
    for (const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
      const line = [last];
      for (const sign of [-1,1]) {
        let a=x+sign*dx, b=y+sign*dy;
        while (a>=0 && b>=0 && a<15 && b<15) {
          const at = String.fromCharCode(65+a) + String(b+1);
          if (!stones.has(at)) break;
          if (sign<0) line.unshift(at); else line.push(at);
          a+=sign*dx; b+=sign*dy;
        }
      }
      if (line.length>=5) return line;
    }
    return [];
  }
  function socialFields(request) {
    const fields = {};
    for (const [key,max] of [["say",500],["status",80]]) {
      if (request[key] === undefined) continue;
      if (typeof request[key] !== "string" || !request[key].trim() || request[key].length>max)
        refuse(400, (key==="say"?"发言":"状态") + "需要 1–" + max + " 个字符");
      fields[key] = request[key].trim();
    }
    if (request.emotion !== undefined) {
      if (!reactions.get(request.emotion)) refuse(400,"请选择有效的表情");
      fields.emotion = request.emotion;
    }
    return fields;
  }
  function takeSpectatorSeat(board, player, seat) {
    if (seat !== undefined && (!Number.isInteger(seat) || seat<1 || seat>64))
      refuse(400,"观众席编号为 1–64");
    const used = new Set(Object.entries(board.spectators).filter(([id])=>id!==player).map(([,n])=>n));
    let target = seat ?? board.spectators[player] ?? 1;
    if (seat !== undefined && used.has(seat)) refuse(409,"该观众席已有人入座");
    while (used.has(target)) target++;
    if (target>64) refuse(409,"观众席已满");
    board.spectators[player] = target;
  }
  function play(group, request, user, time = new Date().toISOString()) {
    if (!available(group)) refuse(409,"此群未启用五子棋自由规则第 1 版");
    let board = view(group.board);
    const {action} = request, player = user.admin ? "creator" : user.me;
    const color = player && (player===board.black ? "black" : player===board.white ? "white" : null);
    const playersFirst = group.groupSettings?.playersFirst !== false;
    if (!player && !user.admin) refuse(403,"请先领取匿名角色卡");
    const lifecycle = ["prepare","start","restart","destroy"].includes(action);
    if (node) {
      const role=lifecycle?"gm":color?"player":"spectator";
      const apis=color&&!lifecycle?roles.player.variants[color].apis:roles[role].apis;
      if (!Object.hasOwn(apis,action)) refuse(403,"当前角色无权执行该游戏操作");
      for (const [key,spec] of Object.entries(apis[action].params)) {
        const value=request[key];
        if (value===undefined&&!spec.required) continue;
        if ((spec.type==="integer"?!Number.isSafeInteger(value):typeof value!==spec.type)||
            (spec.enum&&!spec.enum.includes(value))) refuse(400,"游戏参数无效 "+key);
      }
    }
    if (lifecycle && !user.admin) refuse(403,"仅群主可管理棋局");
    if (board.phase==="destroyed" && !["prepare","leave"].includes(action))
      refuse(409,"当前棋局已销毁，请等待群主再次准备");
    const socialOnly = action==="interact" || action==="watch" || (action==="leave" && !color);
    if (request.round!==board.round || !Number.isSafeInteger(request.revision) || request.revision<0 ||
        request.revision>board.revision || (!socialOnly && request.revision!==board.revision))
      refuse(409,"棋盘已更新，请刷新并核对局号和版本");
    const message = socialFields(request);
    const actor = player || "admin";
    let previous;
    switch (action) {
      case "prepare":
        if (!["idle","destroyed"].includes(board.phase)) refuse(409,"当前棋局已准备或正在进行");
        if (request.color !== undefined) {
          if (!["black","white"].includes(request.color)) refuse(400,"请选择黑方或白方");
          if (color || board[request.color]) refuse(409,"该角色或席位已就座");
          delete board.spectators[player];
          board[request.color] = player;
        }
        board.phase = "ready";
        break;
      case "seat":
        if (!player) refuse(403,"报名需要匿名角色卡");
        if (board.phase!=="ready") refuse(409,"仅准备阶段接受报名");
        if (!["black","white"].includes(request.color)) refuse(400,"请选择黑方或白方");
        if (color || board[request.color]) refuse(409,"该角色或席位已就座");
        delete board.spectators[player];
        board[request.color] = player;
        break;
      case "start":
        if (board.phase!=="ready" || !board.black || !board.white) refuse(409,"需准备棋局并由黑白双方报名");
        board.players = {black:board.black,white:board.white};
        board.phase = "playing";
        break;
      case "move": {
        if (board.phase!=="playing") refuse(409,"棋局未开始或已结束");
        const next = board.moves.length%2 ? "white" : "black";
        if (next!==color) refuse(403,"仅轮到的棋手可以落子");
        if (typeof request.at!=="string" || !/^[A-O]([1-9]|1[0-5])$/i.test(request.at))
          refuse(400,"坐标范围为 A1 至 O15");
        const at = request.at.toUpperCase();
        if (board.moves.includes(at)) refuse(409,"该交叉点已有棋子");
        board.moves.push(at);
        board.winning = winningRun(board.moves);
        if (board.winning.length) board.result = next;
        else if (board.moves.length===225) board.result = "draw";
        if (board.result) board.phase = "finished";
        break;
      }
      case "watch":
        if (!player || color) refuse(403,"仅未参赛的群组角色可进入观众席");
        if (playersFirst && (!board.black || !board.white) && !board.spectators[player])
          refuse(409,"已开启棋手优先，请在黑白两席坐满后入座观战");
        takeSpectatorSeat(board, player, request.seat);
        break;
      case "leave":
        if (!player) refuse(403,"仅匿名角色可以退席");
        if (color) {
          if (board.phase==="playing") refuse(409,"开局后请等待比赛结束再离席");
          if (!playersFirst) takeSpectatorSeat(board, player);
          board[color] = null;
        } else {
          if (!board.spectators[player]) refuse(409,"当前角色尚未入座");
          delete board.spectators[player];
        }
        break;
      case "interact":
        if (!Object.keys(message).length) refuse(400,"请填写发言、状态或表情");
        break;
      case "restart":
      case "destroy": {
        if (["idle","destroyed"].includes(board.phase)) refuse(409,"请先准备棋局");
        previous = {...board,archived:{action,time}};
        board = newRound(previous.round+1, action==="restart" ? "ready" : "destroyed");
        board.spectators = {...previous.spectators};
        if (action==="restart" && request.keepSeats===true) {
          board.black=previous.black;
          board.white=previous.white;
        } else if (!playersFirst) for (const contestant of [previous.black,previous.white]) {
          if (contestant) takeSpectatorSeat(board,contestant);
        }
        board.presence = {...previous.presence};
        break;
      }
      default: refuse(400,"未知的棋局操作");
    }
    if (message.status || message.emotion) {
      const presence = {...board.presence[actor]};
      if (message.status) presence.status = message.status;
      if (message.emotion) presence.emotion = message.emotion;
      board.presence[actor] = presence;
    }
    const event = {seq:++board.socialRevision, role:actor, time, action, ...message};
    if (action==="move") event.at = board.moves.at(-1);
    if (action==="seat" || (action==="prepare" && request.color)) event.color = request.color;
    if (action==="watch") event.seat = board.spectators[player];
    board.events.push(event);
    if (board.events.length>100) board.events.shift();
    if (!socialOnly) board.revision++;
    group.board = board;
    return {previous,current:board};
  }
  const api = {available,newRound,view,winningRun,play};
  if (node) module.exports = api; else globalThis.LanWorkGomokuEngine = api;
})();
