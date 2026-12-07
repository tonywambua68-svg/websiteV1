import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
function Guard({ roles, children }) {
  const { user, isAuthenticated, isLoading, sessionChecked } = useAuthStore();
  const location = useLocation();
  if (!sessionChecked) return /* @__PURE__ */ jsx("p", { className: "wrap py-16 text-sm font-semibold", children: "Checking your session\u2026" });
  if (!isAuthenticated) return /* @__PURE__ */ jsx(Navigate, { to: "/login", replace: true, state: { from: location.pathname } });
  if (!user || !roles.includes(user.role) || user.account_status !== "active") {
    return /* @__PURE__ */ jsxs("div", { className: "wrap py-16", children: [
      /* @__PURE__ */ jsx("h1", { className: "font-display text-2xl font-bold", children: "This area is restricted" }),
      /* @__PURE__ */ jsx("p", { className: "mt-2 text-sm text-muted", children: "Your role does not include this page." })
    ] });
  }
  return /* @__PURE__ */ jsx(Fragment, { children });
}
export {
  Guard as default
};
//# sourceMappingURL=guard.js.map
