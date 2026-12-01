# Modified in the Simplified Chinese fork to translate the node display name.

from aiohttp import web
from server import PromptServer

from .h3_one_node import (
    H3AnimOneNode,
    clear_history,
    compute_best_loop_indices,
    delete_history_item,
    export_from_cache,
    get_all_options,
    list_history,
    load_history_into_node,
    rematte_from_cache,
)

NODE_CLASS_MAPPINGS = {
    "H3AnimOneNode": H3AnimOneNode,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "H3AnimOneNode": "H3Anim 一站式动画工作台",
}

WEB_DIRECTORY = "./web/js"

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]


@PromptServer.instance.routes.get("/h3anim/options")
async def h3anim_get_options(request):
    return web.json_response({"ok": True, **get_all_options()})


@PromptServer.instance.routes.get("/h3anim/history")
async def h3anim_get_history(request):
    return web.json_response({"ok": True, "items": list_history()})


@PromptServer.instance.routes.post("/h3anim/history_load")
async def h3anim_history_load(request):
    try:
        data = await request.json()
        res = load_history_into_node(
            node_id=str(data.get("node_id", "")),
            history_id=str(data.get("history_id", "")),
            cfg=data.get("config", {}),
        )
        return web.json_response({"ok": True, **res})
    except Exception as exc:
        return web.json_response({"ok": False, "error": str(exc)}, status=400)


@PromptServer.instance.routes.post("/h3anim/history_delete")
async def h3anim_history_delete(request):
    try:
        data = await request.json()
        hid = str(data.get("history_id", ""))
        if hid == "__ALL__":
            clear_history()
        else:
            delete_history_item(hid)
        return web.json_response({"ok": True, "items": list_history()})
    except Exception as exc:
        return web.json_response({"ok": False, "error": str(exc)}, status=400)


@PromptServer.instance.routes.post("/h3anim/rematte")
async def h3anim_rematte(request):
    try:
        data = await request.json()
        result = rematte_from_cache(
            node_id=str(data.get("node_id", "")),
            cfg=data.get("config", {}),
        )
        return web.json_response({"ok": True, **result})
    except Exception as exc:
        return web.json_response({"ok": False, "error": str(exc)}, status=400)


@PromptServer.instance.routes.post("/h3anim/auto_loop")
async def h3anim_auto_loop(request):
    try:
        data = await request.json()
        indices = compute_best_loop_indices(
            node_id=str(data.get("node_id", "")),
            target_frames=int(data.get("target_frames", 12)),
            start_frame=int(data.get("start_frame", 0)),
            end_frame=int(data.get("end_frame", -1)),
        )
        return web.json_response({"ok": True, "indices": indices})
    except Exception as exc:
        return web.json_response({"ok": False, "error": str(exc)}, status=400)


@PromptServer.instance.routes.post("/h3anim/studio_export")
async def h3anim_studio_export(request):
    try:
        data = await request.json()
        result = export_from_cache(
            node_id=str(data.get("node_id", "")),
            state=data.get("state", {}),
            mirrored=bool(data.get("mirrored", False)),
        )
        return web.json_response({"ok": True, **result})
    except Exception as exc:
        return web.json_response({"ok": False, "error": str(exc)}, status=400)