import { createRoot } from "react-dom/client";
import { GnosisPage2Preview } from "../../src/components/clinic/gnosis-page2-preview";
// Explicit isolated entry point only; never imported by the Next application.
createRoot(document.getElementById("root")!).render(<GnosisPage2Preview templateImage="/template.png" />);
