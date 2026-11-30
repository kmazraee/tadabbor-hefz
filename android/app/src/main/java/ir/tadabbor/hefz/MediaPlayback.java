package ir.tadabbor.hefz;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import org.json.JSONObject;

/**
 * Recitation controls outside the app: a media notification (play/pause, previous and next verse, close) and the
 * lock-screen / headset controls through a MediaSession. The audio itself keeps playing in the page's WebView;
 * this foreground service keeps the app alive while it plays with the screen off, and hands every button press
 * back to the page (window.__media). The page starts and updates it with Android.mediaState(json) and removes it
 * with Android.mediaStop() when the recitation is stopped or finished.
 */
public class MediaPlayback extends Service {
    static final String CH = "playback";
    static final int ID = 31;
    static final String A_PLAY = "ir.tadabbor.hefz.M_PLAY", A_PAUSE = "ir.tadabbor.hefz.M_PAUSE",
            A_NEXT = "ir.tadabbor.hefz.M_NEXT", A_PREV = "ir.tadabbor.hefz.M_PREV", A_STOP = "ir.tadabbor.hefz.M_STOP";

    private static final Handler main = new Handler(Looper.getMainLooper());
    private static volatile MediaPlayback live;
    /** Last state sent by the page, applied when the service comes up */
    private static volatile JSONObject pending;

    private MediaSession session;
    private Bitmap art;
    private boolean foreground, everForeground;

    // Audio focus: when another app needs the sound for a while (recording a voice message, a call, a voice
    // assistant) the recitation pauses, and it goes on by itself once that app is done. A permanent loss
    // (another player starts music) only pauses. Short sounds that only ask others to duck (notifications) are ignored.
    private AudioManager am;
    private AudioFocusRequest focusReq;
    private boolean hasFocus, pausedByFocus;
    private final AudioManager.OnAudioFocusChangeListener focusListener = change -> main.post(() -> {
        switch (change) {
            case AudioManager.AUDIOFOCUS_LOSS_TRANSIENT:
                hasFocus = false;
                if (pending != null && pending.optBoolean("playing")) { pausedByFocus = true; toPage("pause"); }
                break;
            case AudioManager.AUDIOFOCUS_LOSS:
                hasFocus = false;
                pausedByFocus = false;
                if (pending != null && pending.optBoolean("playing")) toPage("pause");
                break;
            case AudioManager.AUDIOFOCUS_GAIN:
                hasFocus = true;
                if (pausedByFocus) { pausedByFocus = false; toPage("play"); }
                break;
        }
    });

    @SuppressWarnings("deprecation")
    private void takeFocus() {
        pausedByFocus = false;
        if (hasFocus || am == null) return;
        int r;
        if (Build.VERSION.SDK_INT >= 26) {
            if (focusReq == null) focusReq = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    .setWillPauseWhenDucked(false)
                    .setOnAudioFocusChangeListener(focusListener, main)
                    .build();
            r = am.requestAudioFocus(focusReq);
        } else {
            r = am.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
        }
        hasFocus = r == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    @SuppressWarnings("deprecation")
    private void dropFocus() {
        pausedByFocus = false;
        if (am == null) return;
        if (Build.VERSION.SDK_INT >= 26) { if (focusReq != null) am.abandonAudioFocusRequest(focusReq); }
        else am.abandonAudioFocus(focusListener);
        hasFocus = false;
    }

    /** Called from the page (any thread): show or update the notification. */
    static void update(Context c, String json) {
        try { pending = new JSONObject(json); } catch (Exception e) { return; }
        main.post(() -> {
            if (live != null) { live.apply(); return; }
            Intent i = new Intent(c, MediaPlayback.class);
            try {
                if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
            } catch (Exception e) { /* not allowed right now (app in the background): the next update tries again */ }
        });
    }

    /** Called from the page: playback stopped or finished, the notification goes away. */
    static void stop() {
        pending = null;
        main.post(() -> { if (live != null) live.shutdown(); });
    }

    @Override
    public void onCreate() {
        super.onCreate();
        live = this;
        am = (AudioManager) getSystemService(AUDIO_SERVICE);
        art = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);
        session = new MediaSession(this, "tadabbor-recitation");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { toPage("play"); }
            @Override public void onPause() { toPage("pause"); }
            @Override public void onSkipToNext() { toPage("next"); }
            @Override public void onSkipToPrevious() { toPage("prev"); }
            @Override public void onStop() { toPage("stop"); }
        });
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        session.setSessionActivity(PendingIntent.getActivity(this, 30, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        session.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        if (a == null) { if (pending == null) { shutdown(); return START_NOT_STICKY; } apply(); return START_NOT_STICKY; }
        // a button on the notification
        if (pending == null && !A_STOP.equals(a)) apply();
        switch (a) {
            case A_PLAY: toPage("play"); break;
            case A_PAUSE: toPage("pause"); break;
            case A_NEXT: toPage("next"); break;
            case A_PREV: toPage("prev"); break;
            case A_STOP: toPage("stop"); shutdown(); break;
        }
        return START_NOT_STICKY;
    }

    /** Sends a button press to the page; if the app's screen is gone there is nothing left to control. */
    private void toPage(String act) {
        if (!MainActivity.media(act)) shutdown();
    }

    private PendingIntent action(String a, int req) {
        return PendingIntent.getService(this, req, new Intent(this, MediaPlayback.class).setAction(a),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification.Action button(int icon, String title, String a, int req) {
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), title, action(a, req)).build();
    }

    @SuppressWarnings("deprecation")
    private void apply() {
        JSONObject s = pending;
        if (s == null) { shutdown(); return; }
        boolean playing = s.optBoolean("playing");
        // Playing: hold the audio focus. Paused by the user: let it go. Paused because another app took the sound: keep
        // listening, so the recitation can go on when that app is done.
        if (playing) takeFocus(); else if (!pausedByFocus) dropFocus();
        String title = s.optString("title"), artist = s.optString("artist"), album = s.optString("album", getString(R.string.app_name));

        session.setMetadata(new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, album)
                .putBitmap(MediaMetadata.METADATA_KEY_ART, art)
                .build());
        long acts = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP;
        if (s.optBoolean("next", true)) acts |= PlaybackState.ACTION_SKIP_TO_NEXT;
        if (s.optBoolean("prev", true)) acts |= PlaybackState.ACTION_SKIP_TO_PREVIOUS;
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(acts)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
                .build());

        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            if (nm.getNotificationChannel(CH) == null) {
                NotificationChannel ch = new NotificationChannel(CH, "پخش قرائت", NotificationManager.IMPORTANCE_LOW);
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
            b = new Notification.Builder(this, CH);
        } else {
            b = new Notification.Builder(this);
        }
        b.setSmallIcon(R.drawable.ic_notify)
                .setLargeIcon(art)
                .setContentTitle(title)
                .setContentText(artist)
                .setSubText(album)
                .setContentIntent(session.getController().getSessionActivity())
                .setDeleteIntent(action(A_STOP, 35))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setShowWhen(false)
                .setOnlyAlertOnce(true)
                .setOngoing(playing)
                .addAction(button(R.drawable.ic_m_prev, "آیه قبل", A_PREV, 31))
                .addAction(playing ? button(R.drawable.ic_m_pause, "مکث", A_PAUSE, 32) : button(R.drawable.ic_m_play, "پخش", A_PLAY, 33))
                .addAction(button(R.drawable.ic_m_next, "آیه بعد", A_NEXT, 34))
                .addAction(button(R.drawable.ic_m_close, "بستن", A_STOP, 36))
                .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_LOW);
        Notification n = b.build();

        // While reciting: a foreground service, so the recitation goes on with the screen off.
        // (The first time also when paused: a service started with startForegroundService has to call startForeground.)
        if (playing || !everForeground) {
            everForeground = true;
            try {
                if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                else startForeground(ID, n);
                foreground = true;
            } catch (Exception e) {
                nm.notify(ID, n);
            }
        }
        if (!playing) {
            // Paused: the notification stays (it can be swiped away) and the service no longer holds the app in the foreground
            if (foreground) {
                if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_DETACH); else stopForeground(false);
                foreground = false;
            }
            nm.notify(ID, n);
        }
    }

    private void shutdown() {
        pending = null;
        dropFocus();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        foreground = false;
        try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(ID); } catch (Exception ignored) { }
        stopSelf();
    }

    /** The app was swiped away from recent apps: the page (and its audio) is gone, so is the notification */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        shutdown();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        if (live == this) live = null;
        try { session.setActive(false); session.release(); } catch (Exception ignored) { }
        try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(ID); } catch (Exception ignored) { }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
