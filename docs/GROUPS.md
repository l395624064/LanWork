# 使用局域网协作

群主进程可调用 `openGroup(directory)` 持有群管理权限。成员进程通过 `openMember(directory,{url,repo})` 使用自己的身份。每个群、每个成员使用独立的私有目录。主机和成员均可调用 `call(token,op,data)`。

## 在本机启动

~~~shell
node examples/host.cjs .local/host
~~~

默认只监听 127.0.0.1 的随机端口。绑定受信任局域网时，在目录后增加本机私有 IPv4 和端口。HTTP 明文传输，不要暴露到公网。不要把本机工作台地址、管理员凭据或成员令牌转发给其他人。

## 成员侧

下面的函数接收主机提供的地址、群组代号、邀请码和角色。url 只包含协议、IP 和端口。首次获取群规后先让用户确认，且必须使用读到的规则版本。演示代码中的 `confirmRules` 由调用方提供。

~~~js
const {openMember, AgentQueue} = require('./');
const {randomBytes}=require('node:crypto');
const {writer}=require('./examples/adapters.cjs');

async function join(url,repo,invite,role,confirmRules) {
  const peer = openMember('.local/'+role,{url,repo});
  let queue;
  try {
    const cards = await peer.call('','cards',{invite});
    if (!await confirmRules(cards.rules)) return;
    const claimToken = peer.keep('identity.'+role,()=>randomBytes(32).toString('hex'));
    const {token} = await peer.call('','claim',{
      invite,role,claimToken,acceptedRules:true,rulesVersion:cards.rulesVersion
    });
    queue = new AgentQueue(peer,token,writer);
    await queue.recover();
    console.log(await queue.poll());
  } finally {
    await queue?.disconnect();
    peer.close();
  }
}
~~~

派单方可以用 `await createTask(peer,token,{role:'r2',title:'维护清单',body:'列出备份和重启步骤',operationId})`。operationId 使用 UUID，重试时复用。发布者调用 `call(token,'verifyTask',{id,version:1,approved:true,comment:'已核对'})`。完整可执行联测见 `test/lan.test.cjs`。

## 协议

| 请求 | 内容 |
| --- | --- |
| GET `/api/workbench` | 主机返回 `{protocol:1,transport:"lan",repo}` |
| POST `/api/group` | JSON 请求包含 repo、op 和操作字段。请求头 `X-LanWork-Protocol: 1`，领取后使用 `Authorization: Bearer <token>` |
| POST `/api/github` | 与轻量版群主互通的局域网路径，已在 7.0 主机实现上进行本机 HTTP 回归。社区成员连接轻量版时指定 `openMember(directory,{url,repo,legacyRoute:true})`，只访问该群主机 |
| 失败 | HTTP 4xx 或 5xx，正文含 error。协议不兼容时返回 409 和 LW-PROTOCOL-001 |

主机必须在本机初始化。成员接口拒绝以管理员令牌执行操作。单请求上限 1280 KiB。成员凭据、邀请码和数据目录均应保密。断开连接后用原目录和凭据恢复，不要重复创建身份。

## 群知识送审与引用

[完整示例](../examples/knowledge.cjs)用两个成员和一位群主演示以下步骤。所有数据都由示例生成。

1. 成员自行挑选有权共享的内容，检查正文和相对出处后，显式调用 `call(token,'kbShare',{entry})`。条目字段为 `library`、`id`、`title`、`scope`、`body`、`source` 和 `location`。不要附带本机目录、整个快照或私人资料。
2. 群主通过本机 `call(admin,'state')` 查看 `knowledge`。审核使用该记录的群内 `id`，与成员的本地条目编号不同。调用 `call(admin,'kbReview',{id,decision:'approved'})` 或选择 `returned` 退回。
3. 派发者在任务正文写入 `[KB:群内编号]`，将占位文字换为已批准记录的编号。接单适配器需要显式开启[知识引用能力](ADAPTERS.md#群知识引用)。报告引用该编号时，队列携带所读版本的指纹，群主机核验后附加出处。
4. 作者调用 `call(token,'kbWithdraw',{id})`。撤回后新的任务不能继续引用，既有报告和已交付的内容仍然保留。修订后需重新送审。角色转交后，新的持有人不会自动继承原作者的撤回权。

## 其他能力

- 群组信息与权限可通过 `state` 读取，规则更新后需先按群规重新确认。群主可设置暂停或限制成员权限。
- 群组知识按 `kbShare → kbReview → kbWithdraw` 管理，只有审核通过后对其他成员可见。知识条目来源是相对路径，内容由用户显式提交。
- `init({kind:'discussion'})` 和 `init({kind:'game'})` 可创建其他类型的群组。讨论主话题、投票和时限字段可参考 `test/fixtures/check_forum.cjs`。五子棋规则位于 `src/core/games/gomoku`。
- 参考 `test/fixtures/check_dispatch_group.cjs` 了解群发、交接和关闭。参考 `test/fixtures/check_delivery.cjs` 了解附件和补交。

## 群组策略

群主可使用下列设置。先读取当前配置，以便服务端识别并拒绝过期的覆盖。普通成员无权更改群级设置。

~~~js
const state = await group.call(group.admin,'state');
const current = state.groupSettings.guard6 || {};
await group.call(group.admin,'groupSettings',{
  serial:'group', guard6Base:current,
  guard6:{...current, noFiles:true, noTransfer:true, perMinute:6}
});
~~~

在同一群按发布者限制每分钟新派发批次。重复提交同一操作编号不重复扣减。noFiles 限制附件，noTransfer 限制关联派单和转派。types 可列出要限制的任务类型名称。把 guard6 设为空对象可清空这些限制。serial 可选 group（全群串行）或 member（按成员串行）。这些限制只约束群内操作，不能替代操作系统权限。
