import { appState, HeaderPanelOptionType, HeaderType, type PageConfig } from "../AppState.svelte";

export function load(): PageConfig {
    return {
        title: "Dashboard",
        id: "dashboard",
        header: {
            menu: {
                type: HeaderType.Default,
                panels: []
            }
        }
    }
}