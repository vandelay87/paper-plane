import { validateDesign, type Design } from "@akli-dev/paper-plane";
import { Button } from "@akli-dev/ui";
import type { FC } from "react";
import { useNavigate } from "react-router-dom";

import { describeProblems } from "../game/design-problems";
import type { PersonalBest } from "../game/local-store";
import WingEditor from "../game/WingEditor";
import Page from "./Page";

import styles from "./HangarPage.module.css";

const PROBLEMS_ID = "design-problems";

type Props = {
  design: Design;
  best: PersonalBest | null;
  onChange: (design: Design) => void;
};

/** Where the plane is designed: the wing outline, folds and paper budget. */
const HangarPage: FC<Props> = ({ design, best, onChange }) => {
  const navigate = useNavigate();
  const validation = validateDesign(design);

  return (
    <Page heading="Hangar">
      <WingEditor
        design={design}
        problems={validation.valid ? [] : describeProblems(validation.reasons)}
        problemsId={PROBLEMS_ID}
        onChange={onChange}
      />
      <div className={styles.actions}>
        <Button
          disabled={!validation.valid}
          ariaDescribedBy={validation.valid ? undefined : PROBLEMS_ID}
          onClick={() => void navigate("/")}
        >
          Fly it
        </Button>
        <Button
          variant="outline"
          disabled={best === null}
          onClick={() => best && onChange(best.design)}
        >
          Load best design
        </Button>
      </div>
    </Page>
  );
};

export default HangarPage;
