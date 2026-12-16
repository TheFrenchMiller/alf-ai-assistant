import ReactDOM from "react-dom/client";
import App from "./App";
import "./App.css";

try {
  const savedTheme = localStorage.getItem("alf_theme_mode");
  if (savedTheme === "light" || savedTheme === "dark") {
    document.documentElement.dataset.theme = savedTheme;
  }
  const savedFont = localStorage.getItem("alf_font_preset");
  document.documentElement.dataset.font = savedFont === "tech" ? "tech" : "agency";
} catch {
  document.documentElement.dataset.font = "agency";
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <App />,
);
