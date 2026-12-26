import { render } from "preact";

const root = document.querySelector("#app");
if (!root) {
  throw new Error("missing #app");
}

render(<p data-consumer-empty="">Empty</p>, root);
