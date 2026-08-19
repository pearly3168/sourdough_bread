window.addEventListener("load", async () => {
  pickup_method_set_event();
  get_setting_show();
  get_orderable_menu();
});

let remain_count = 0;
async function get_setting_show() {
  let res = await post("get_setting");
  let data = res.data;
  start_notice.innerHTML = text_to_html(data.主要公告文字);
  count_img.src = data.價目表圖片;
  pickup_method_img.src = data.取貨方式圖片;
  if(data.休息中不可預訂) main.setAttribute("state", "rest");
  else main.setAttribute("state", "normal");
  rest_img.src = data.休息公告圖片 || "";
  rest_notice.innerHTML = text_to_html(data.休息公告文字);
}
async function get_orderable_menu() {
  let date_select = find("#out_oven_date_select");
  date_select.innerHTML = '<option value="" hidden>讀取中...</option>';
  let tbody = find("#count_table tbody");
  tbody.innerHTML = "<tr><td>正在讀取口味列表...</td></tr>";
  remain_count = 0;
  remain_count_el.innerText = `...`;

  let res = await post("get_orderable_menu");
  remain_count_el.innerText = `請先選擇開窯日`;
  date_select.innerHTML = '<option value="">選擇開窯日</option>';
  res.date_arr.forEach(date => {
    let show_str = data_date_to_show_str(date);
    new_el_to_el(date_select, "option", {value: date}, show_str);
  });
  tbody.innerHTML = "";
  res.product_list.forEach(product => {
    let tr = new_el_to_el(tbody, "tr", {pid: product.id}, [
      new_el("td.name", product.name),
      new_el("td", create_int_input_set()),
    ]);
  });
}
function create_int_input_set() {
  let minus_btn = new_el("button", "-");
  let plus_btn = new_el("button", "+");
  let input = new_el("input", {type: "number", value: 0});
  input.addEventListener("change", () => {
    input.value = Math.max(Math.floor(+input.value), 0);
  });
  minus_btn.addEventListener("click", () => {
    input.value = Math.max(+input.value - 1, 0);
  });
  plus_btn.addEventListener("click", () => {
    input.value = +input.value + 1;
  });
  return new_el("div.num_input_set", [minus_btn, input, plus_btn]);
}
function pickup_method_set_event() {
  pickup_method_select.addEventListener("change", () => {
    let can_date = false, can_time = false, can_store = false;
    switch(pickup_method_select.value) {
      case "烘焙廚房自取": break;
      case "店鋪約取": can_date = true; can_time = true; break;
      case "711常溫": can_store = true; break;
      case "711冷凍": can_store = true; break;
    }
    find("#info_table tr:has(#info_pickup_date)").classList.toggle("hidden", !can_date);
    find("#info_table tr:has(#info_pickup_time)").classList.toggle("hidden", !can_time);
    find("#info_table tr:has(#info_pickup_store)").classList.toggle("hidden", !can_store);
  });
}
async function get_orderable_count() {
  let out_oven_date = out_oven_date_select.value;
  if(!out_oven_date) {
    remain_count = 0;
    remain_count_el.innerText = `請先選擇開窯日`;
    return;
  }
  out_oven_date_select.setAttribute("disabled", "");
  remain_count = 0;
  remain_count_el.innerText = `正在讀取數量中...`;
  let res = await post("get_orderable_count", {out_oven_date});
  remain_count = res.remain_count;
  remain_count_el.innerText = ``;
  out_oven_date_select.removeAttribute("disabled");
}

function get_product_list() {
  let product_list = [];
  find_all("#count_table tr").forEach(tr => {
    if(!tr.matches(":has(input)")) return;
    let id = tr.getAttribute("pid");
    let name = find(tr, "td.name").innerText;
    let count = +find(tr, "input").value || 0;
    if(!count) return;
    product_list.push({id, name, count});
  });
  return product_list;
}
function get_info() {
  let info = {
    pickup_method: pickup_method_select.value,
  };
  find_all("#info_table tr:not(.hidden) input").forEach(input => {
    let key = input.id.replace(/^info_/, "");
    info[key] = input.value.trim();
  });
  return info;
}

async function submit() {
  let data = {
    out_oven_date: out_oven_date_select.value,
    product_list: get_product_list(),
    info: get_info(),
    remark: remark_el.value.trim(),
  };
  if(!submit_check(data)) return;
  lock_all(true);
  try {
    let res = await post("order", {data});
    if(res.done) alert("已收到訂單");
    else {
      alert("錯誤：" + res.error || "未知的錯誤");
      await Promise.all([
        get_setting_show(),
        get_orderable_menu(),
      ]);
      lock_all(false);
    }
  }
  catch (err) {
    alert("錯誤：請檢查網路連線");
    lock_all(false);
  }
}
function submit_check({out_oven_date, product_list, info, remark}) {
  let str_arr = [];
  let sum_count = product_list.reduce((p, product) => p + product.count, 0);
  if(sum_count <= 0) str_arr.push("未填寫口味和數量！");
  if(!out_oven_date) str_arr.push("未選擇開窯日！");
  else if(typeof remain_count == "string") str_arr.push("目前不可預訂！");
  else if(sum_count > remain_count) str_arr.push("預訂數量超過剩餘數量！");
  if(info.name == "") str_arr.push("未填寫姓名！");
  if(info.phone == "") str_arr.push("未填寫電話！");
  if(info.pickup_date == "") str_arr.push("未填寫取貨日期！");
  if(info.pickup_time == "") str_arr.push("未填寫取貨時間！");
  if(info.pickup_store == "") str_arr.push("未填寫取件門市！");
  if(remark.length >= 500) str_arr.push("備註的內容太長了(最多500字)！");
  if((remark.match(/\n/g)?.length || 0) >= 5) str_arr.push("備註的內容太多換行(最多5行)！");
  if(str_arr.length) alert(str_arr.join("\n"));
  else return true;
}
function lock_all(val) {
  find_all("input, select, button").forEach(el => {
    if(val) el.setAttribute("disabled", "");
    else el.removeAttribute("disabled");
  });
}



function data_date_to_show_str(data_date) {
  if(!data_date) return "未定";
  let nd = new Date(data_date.toString().replace(/(....)(..)(..)/, "$1/$2/$3"));
  let now = new Date();
  let str = (nd.getMonth() + 1) + "/" + nd.getDate();
  if(nd.getFullYear() != now.getFullYear()) str = nd.getFullYear() + "/" + str;
  return str;
}
function text_to_html(text) {
  return text.replace(/\n/g, "<br>")
  .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank">$1</a>');
}
function post(action, data = {}) {
  if(!window.XMLHttpRequest) {
    alert('無法連線，請更換瀏覽器');
    return;
  }
  data.action = action || "";
  let url = "https://script.google.com/macros/s/AKfycbzDLf1q-TfQMdmrgl24vU3kFBFO3HapsiYJo4QGTt356xFCIVE9PJ7mFpMansPugNJVMg/exec";
  return new Promise((resolve, reject) => {
    let xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.responseType = "json";
    xhr.addEventListener("load", () => {
      if(xhr.status == 200) {
        resolve(xhr.response);
      }
      else {
        reject(xhr.status);
      }
    });
    xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded");
    let content = JSON.stringify(data);
    xhr.send("content=" + encodeURI(content.replace(/\&/g, "＆")));
  });
}
