import {createContext, useContext} from "react";

// True only inside the full MediSync master cut. Segments then drop their own narration and
// caption boxes (the master re-voices the film and draws its own subtitles above the transitions);
// music and interface sound effects stay. Standalone compositions are unchanged.
export const MasterCutContext = createContext(false);
export const useMasterCut = () => useContext(MasterCutContext);
