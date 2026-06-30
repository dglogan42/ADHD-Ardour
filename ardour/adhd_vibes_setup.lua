ardour {
	["type"]    = "EditorAction",
	name        = "ADHD Vibes — Session Setup",
	author      = "tinkering-engineer",
	description = [[Builds a starter ADHD Vibes session: a Host and a Guest audio
track, each with Ardour's gate (a-Gate / a-Expander) inserted as the FIRST plugin
and left bypassed. The web control surface / Nektar LX25+ then engages and tunes
the gate over OSC (Host = strip 1, gate = plugin 1). Run once on an empty session,
then Session > Save As Template to reuse every episode.]]
}

function factory ()
	return function ()
		-- Mono variants first: a voice track is mono at the point the gate sits.
		local GATE_IDS = {
			"urn:ardour:a-gate", "urn:ardour:a-gate#stereo",
			"urn:ardour:a-expander", "urn:ardour:a-expander#stereo",
			"a-Gate", "a-Expander",
		}

		-- Try each candidate id until this Ardour build instantiates one.
		local function make_gate ()
			for _, id in ipairs(GATE_IDS) do
				local ok, proc = pcall(ARDOUR.LuaAPI.new_plugin,
					Session, id, ARDOUR.PluginType.LV2, "")
				if ok and proc and not proc:isnil() then
					return proc, id
				end
			end
			return nil, nil
		end

		-- new_audio_track returns a list; grab the first track out of it.
		local function first_track (list)
			if not list then return nil end
			local ok_front, t = pcall(function () return list:front() end)
			if ok_front and t and not t:isnil() then return t end
			for tr in list:iter() do return tr end -- fallback: iterate
			return nil
		end

		local function insert_first (track, proc)
			-- add_processor_by_index(proc, slot 0 = top of chain, streams, activate)
			local ok = pcall(function ()
				track:add_processor_by_index(proc, 0, nil, true)
			end)
			if not ok then -- some builds want the Route interface explicitly
				track:to_route():add_processor_by_index(proc, 0, nil, true)
			end
		end

		local function add_voice (name)
			local list = Session:new_audio_track(
				1, 2, nil, 1, name,
				ARDOUR.PresentationInfo.max_order, ARDOUR.TrackMode.Normal)
			local track = first_track(list)
			if not track then
				print("ADHD Vibes: could not create track '" .. name .. "'")
				return
			end
			local gate, id = make_gate()
			if gate then
				insert_first(track, gate)
				pcall(function () gate:deactivate() end) -- start bypassed
				print(string.format(
					"ADHD Vibes: '%s' ready — gate (%s) is plugin #1, bypassed.", name, id))
			else
				print("ADHD Vibes: '" .. name ..
					"' created, but no gate plugin was found. Drag a-Gate on manually.")
			end
		end

		add_voice("Host")  -- track 1  -> OSC strip 1
		add_voice("Guest") -- track 2  -> OSC strip 2
		pcall(function () Session:save_state("") end)
		print("ADHD Vibes: setup complete. Engage the gate from the control surface or LX25+.")
	end
end
