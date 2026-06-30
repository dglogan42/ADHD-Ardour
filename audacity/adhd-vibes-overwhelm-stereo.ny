;nyquist plug-in
;version 4
;type generate
;name "ADHD Vibes Overwhelm (Stereo)..."
;action "Surrounding you with a too-loud world..."
;author "tinkering-engineer"
;release "1.0.0"
;copyright "Released under the MIT License"

;; Stereo sibling of adhd-vibes-overwhelm.ny. Same five layers, but spread across the
;; field so it wraps around the listener: babble is decorrelated L/R, the notification
;; pings wander left-to-right on a slow random pan, while the drone/hum/ring sit centred.
;; A true Mid/Side "Stereo width" control narrows it back to mono at 0% and full at 100%.
;; Generate onto a STEREO track.
;;
;; NOTE: idiomatic Nyquist, not yet run in Audacity here -- generate a few seconds, tune.

;control intensity "Intensity"     real "%"       50  0  100
;control dur       "Duration"      real "seconds" 10  1  120
;control width     "Stereo width"  real "%"       80  0  100
;control level     "Output level"  real "dB"     -12 -48    0

(setf k (/ intensity 100.0))
(setf w (/ width 100.0))
(setf out-gain (db-to-linear level))

(defun tone (hz) (stretch dur (hzosc hz)))

;; centred (mono) layers -- identical in both channels
(defun air ()  (mult 0.35 (lowpass8 (noise dur) 180)))
(defun hum ()  (mult (* 0.18 k)
                     (sum (tone 50) (mult 0.5 (tone 100)) (mult 0.3 (tone 150)))))
(defun ring () (mult (* 0.08 k k) (tone 5200)))

;; one independent babble voice (call twice for decorrelated L/R)
(defun babble ()
  (mult (* 0.9 k)
        (mult (lowpass8 (highpass8 (noise dur) 300) 3000)
              (s-max 0.0 (lowpass8 (noise dur) 7)))))

;; a notification blip, and a train of them
(defun blip () (mult (pwl 0.004 1 0.10 0) (hzosc 1180)))
(defun ping-train ()
  (let* ((gap (/ 1.0 (+ 0.4 (* 4.0 k))))
         (seg (+ 0.12 gap))
         (n   (+ 2 (truncate (/ dur seg)))))
    (mult (* 0.5 k) (seqrep (i n) (seq (blip) (s-rest gap))))))

;; slow random pan position for the pings, 0..1
(setf ping-pan
  (s-min 1.0 (s-max 0.0 (sum 0.5 (mult 0.5 (lowpass8 (noise dur) 3))))))

(setf centre (sum (air) (hum) (ring)))
(setf pings (ping-train))

;; per-channel pre-width sums
(setf left  (sum centre (babble) (mult pings (sum 1.0 (mult -1.0 ping-pan)))))
(setf right (sum centre (babble) (mult pings ping-pan)))

;; Mid/Side width control: width 0 -> mono, 100 -> full spread
(setf mid  (mult 0.5 (sum left right)))
(setf side (mult (* 0.5 w) (sum left (mult -1.0 right))))

(defun finish (sig) (extract-abs 0 dur (clip (mult out-gain sig) 0.98)))

(vector (finish (sum mid side))
        (finish (sum mid (mult -1.0 side))))
