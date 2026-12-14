# 输入框约定：默认关闭浏览器自动填充

> 适用范围：工具箱内所有工具（`pwa/*/`）。
> 结论：**任何输入框默认都要关闭自动填充识别**；确实需要浏览器填表（如地址、密码、支付卡）时才例外。

## 为什么要这样做

移动端 Chrome / iOS Safari / 1Password / LastPass 会按启发式规则猜测输入框用途。猜错时会出现：

- 键盘上方多出一条「钥匙 / 卡片 / 定位」工具条，把内容顶上去（就是汇率搜索框那次）
- 聚焦输入框时弹出账号、地址、银行卡候选
- 表单被整体识别为登录/支付表单，触发额外的自动填充 UI

对工具类页面（搜索、金额、名称、日期）这些全是干扰，没有一个是需要的。

## 标准做法

### 静态 HTML

```html
<input
  type="search"
  name="fx-amt-a"
  inputmode="decimal"
  autocomplete="off"
  autocorrect="off"
  autocapitalize="none"
  spellcheck="false"
  data-lpignore="true"
  data-1p-ignore="true"
  data-form-type="other" />
```

要点：

| 属性 | 作用 |
|---|---|
| **`type="search"`** | **关键**。Chrome 会把 search 类型排除在自动填充分类之外，实测能消掉键盘上方那条「钥匙 / 卡片 / 定位」栏；纯 `type="text"` 即使写了 `autocomplete="off"` 仍会被识别 |
| `inputmode="decimal"` | 数字输入用，仍弹出数字键盘（不影响 `type="search"` 的排除效果） |
| `name` | 用业务前缀（`fx-`、`todo-`、`beat-`），避免 `email` / `user` / `card` 这类词 |
| `autocomplete="off"` | 基础开关（Chrome 对密码框会忽略，所以要配合 `type="search"`） |
| `autocorrect` / `autocapitalize` / `spellcheck` | 关闭输入法改写与拼写建议 |
| `data-lpignore` / `data-1p-ignore` | 1Password / LastPass 忽略该字段 |
| `data-form-type="other"` | 告诉密码管理器这不是已知表单类型 |

> **实测结论（2026-12）**：同一个页面上，`type="search"` 的搜索框不再触发自动填充条，而 `type="text"` 的金额框仍会触发。所以单行输入一律优先 `type="search"`。
>
> **限制**：`<textarea>` 没有 search 类型，多行输入只能靠属性 + 布局（`visualViewport` 适配）兜底。

### 动态生成的输入框

模板字符串里同样要带全属性；并且渲染后跑一次兜底：

```js
function hardenInputs() {
  var list = document.querySelectorAll('input, textarea');
  for (var i = 0; i < list.length; i++) {
    var el = list[i];
    var t = (el.getAttribute('type') || 'text').toLowerCase();
    if (t === 'file' || t === 'checkbox' || t === 'radio' || t === 'submit' || t === 'button') continue;
    if (el.hasAttribute && el.hasAttribute('data-allow-autofill')) continue;
    var attrs = {
      autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none',
      spellcheck: 'false', 'data-lpignore': 'true', 'data-1p-ignore': 'true', 'data-form-type': 'other'
    };
    for (var k in attrs) if (attrs.hasOwnProperty(k)) el.setAttribute(k, attrs[k]);
  }
}
```

调用时机：页面初始化、每次列表/面板重渲染之后。

### 例外

确实需要浏览器参与填表时，在元素上加 `data-allow-autofill="true"`，兜底逻辑会跳过它。

## 新增工具检查清单

- [ ] 所有 `<input>` / `<textarea>` 都带标准属性
- [ ] 动态生成的输入框在模板里带属性，且渲染后调用 `hardenInputs()`
- [ ] 手机 Chrome 上逐个聚焦，确认**没有**出现「钥匙 / 卡片 / 定位」工具条
- [ ] 输入法弹出后，页面关键内容仍可见（必要时用 `visualViewport` 适配）

## 已应用

| 工具 | 位置 |
|---|---|
| 汇率计算器 | 金额输入 ×2、货币搜索 |
| 植愈待办 | 待办输入（多行）、新建分类、重命名分类 |
| 节拍 | 事项名称、自定义周期、首次日期、补记日期 |
