-- ADHD Vibes — session setup (Lua console version)
-- Run path: in Ardour open Window > Scripting, paste this whole block, press Enter.
-- (For a reusable button instead, the same logic is installed as an EditorAction at
--  ~/.config/ardour8/scripts/adhd_vibes_setup.lua — find it in Ardour's Script Manager.)
--
-- Builds Host + Guest audio tracks, each with the gate (a-Gate / a-Expander) as the
-- first plugin, left bypassed. Host = OSC strip 1, gate = plugin 1, so the web
-- control surface / LX25+ defaults line up. Then Session > Save As Template to reuse.

local GATE_IDS = {
	"urn:ardour:a-gate", "urn:ardour:a-gate#stereo",
	"urn:ardour:a-expander", "urn:ardour:a-expander#stereo",
	"a-Gate", "a-Expander",
}

local function make_gate ()
	for _, id in ipairs(GATE_IDS) do
		local ok, proc = pcall(ARDOUR.LuaAPI.new_plugin, Session, id, ARDOUR.PluginType.LV2, "")
		if ok and proc and not proc:isnil() then return proc, id end
	end
	return nil, nil
end

local function first_track (list)
	if not list then return nil end
	local ok_front, t = pcall(function () return list:front() end)
	if ok_front and t and not t:isnil() then return t end
	for tr in list:iter() do return tr end
	return nil
end

local function insert_first (track, proc)
	local ok = pcall(function () track:add_processor_by_index(proc, 0, nil, true) end)
	if not ok then track:to_route():add_processor_by_index(proc, 0, nil, true) end
end

local function add_voice (name)
	local list = Session:new_audio_track(1, 2, nil, 1, name,
		ARDOUR.PresentationInfo.max_order, ARDOUR.TrackMode.Normal)
	local track = first_track(list)
	if not track then print("ADHD Vibes: could not create '" .. name .. "'"); return end
	local gate, id = make_gate()
	if gate then
		insert_first(track, gate)
		pcall(function () gate:deactivate() end)
		print(string.format("ADHD Vibes: '%s' ready — gate (%s) is plugin #1, bypassed.", name, id))
	else
		print("ADHD Vibes: '" .. name .. "' created, but no gate found. Drag a-Gate on manually.")
	end
end

add_voice("Host")
add_voice("Guest")
pcall(function () Session:save_state("") end)
print("ADHD Vibes: setup complete.")
