import axios from "axios";
import router from "@/router/index";
import { storeToRefs } from "pinia";
import { MessagePlugin, NotifyPlugin, type TNode } from "tdesign-vue-next";
import settingStore from "@/stores/setting";
import { h } from "vue";
const instance = axios.create();

instance.interceptors.request.use(function (config) {
  const { baseUrl, otherSetting } = storeToRefs(settingStore());
  config.baseURL = baseUrl.value;
  config.timeout = otherSetting.value.axiosTimeOut;
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = token;
  }

  return config;
});

instance.interceptors.response.use(
  function (response) {
    const data = response.data;
    // 检查业务状态码：当 code >= 400 时视为业务错误，提取 message 并 reject
    if (data && typeof data === "object" && "code" in data && data.code >= 400) {
      const errMsg = data.message || "请求失败";
      const err = new Error(errMsg);
      (err as any).code = data.code;
      (err as any).data = data.data;
      (err as any)._isBizError = true;
      // 全局提示业务错误
      MessagePlugin.error(errMsg);
      return Promise.reject(err);
    }
    return data;
  },
  function (error) {
    if (error.status === 401) {
      localStorage.removeItem("token");
      router.push("/login");
      MessagePlugin.error(window.$t("common.sessionExpired"));
    }

    // 从多种来源提取错误消息
    const errorMessage =
      error?.response?.data?.message ||
      error?.response?.data?.error?.message ||
      (typeof error?.response?.data === "string" ? error.response.data : null) ||
      error?.message ||
      "未知错误";

    if (error.message?.includes("Network Error") || error?.response?.data?.message === "Network Error") {
      NotifyPlugin.error({
        title: "Network Error",
        closeBtn: true,
        duration: 3000,
        className: "customNotifyFull",
        content: () =>
          h("div", [
            h("div", { style: { marginBottom: "8px" } }, "网络连接失败，请依次尝试："),
            h("div", { style: { marginBottom: "4px" } }, "1. 右键程序图标 → 以管理员身份运行"),
            h("div", { style: { marginBottom: "4px" } }, "2. 检查后端服务是否已正常启动"),
            h("div", [
              "3. 安装 Visual C++ 运行库：",
              h("div", { style: { display: "flex", gap: "8px", marginTop: "4px" } }, [
                h(
                  "a",
                  {
                    href: "https://aka.ms/vs/17/release/vc_redist.x86.exe",
                    target: "_blank",
                    rel: "noopener noreferrer",
                    style: { color: "#0052d9" },
                  },
                  "32位下载",
                ),
                h(
                  "a",
                  {
                    href: "https://aka.ms/vs/17/release/vc_redist.x64.exe",
                    target: "_blank",
                    rel: "noopener noreferrer",
                    style: { color: "#0052d9" },
                  },
                  "64位下载",
                ),
              ]),
            ]),
          ]),
      });
      return Promise.reject(new Error(errorMessage));
    }

    // HTTP 错误：包装为带明确 message 的 Error，由业务层决定是否提示
    const normalizedErr = new Error(errorMessage);
    (normalizedErr as any).status = error?.response?.status;
    (normalizedErr as any).data = error?.response?.data;
    return Promise.reject(normalizedErr);
  },
);

export default instance;
