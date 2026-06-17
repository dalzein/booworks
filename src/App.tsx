import styles from "./App.module.css";
import Ghost from "./components/Ghost/Ghost";
import GhostTail from "./components/Ghost/GhostTail";
import Lab from "./components/Lab/Lab";
import Header from "./components/Header/Header";
import { GhostProvider } from "./components/Ghost/GhostProvider";

function App() {
  return (
    <GhostProvider>
      <div className={styles.app}>
        <Header />
        <Lab />
        <GhostTail />
        <Ghost />
      </div>
    </GhostProvider>
  );
}

export default App;
