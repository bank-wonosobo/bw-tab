import { recordedVoiceURI } from "@/lib/queue-recorded-voice";
import { UserCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    QueueAnnouncementPlayer,
    QueueCallTracker,
    indonesianQueueVoices,
    loadQueueVoiceOptions,
    saveQueueVoiceOptions,
    type QueueVoiceOptions,
} from "@/lib/queue-voice";
import type { Branch } from "@/types/queue";
import { Head, router, usePoll } from "@inertiajs/react";
import { useEffect, useState } from "react";
type Call = {
    id: string;
    called_at: string;
    ticket: { ticket_code: string; status: string };
    counter: { name: string; code?: string };
};
type Props = {
    branches: Branch[];
    branchId: string;
    calls: Call[];
    counters: {
        id: string;
        name: string;
        is_active: boolean;
        services: { id: string; name: string }[];
        current: {
            ticket_code: string;
            status: "CALLED" | "SERVING";
            service: { name: string };
        } | null;
        officer: { id: number; name: string; photo_url?: string | null } | null;
    }[];
    settings: {
        title: string;
        message: string;
        poll_seconds: number;
        sound: boolean;
        video_url: string | null;
    };
};

function OfficerAvatar({ name, photoUrl }: { name: string; photoUrl?: string | null }) {
    return (
        <div
            className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blue-100 text-blue-700 ring-4 ring-white"
            aria-label={`Foto ${name}`}
        >
            {photoUrl ? (
                <img src={photoUrl} alt={`Foto ${name}`} className="h-full w-full object-cover" />
            ) : (
                <HugeiconsIcon icon={UserCircleIcon} size={32} strokeWidth={1.6} />
            )}
        </div>
    );
}

function AdvertisementVideo({ url }: { url: string | null }) {
    const [failed, setFailed] = useState(false);

    return (
        <div className="flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            {url && !failed ? (
                <video
                    aria-label="Video iklan Bank Wonosobo"
                    className="h-full w-full object-contain"
                    src={url}
                    autoPlay
                    loop
                    muted
                    playsInline
                    controls
                    preload="metadata"
                    onError={() => setFailed(true)}
                >
                    Perangkat ini tidak mendukung pemutaran video.
                </video>
            ) : (
                <div role="status" className="p-6 text-center">
                    <p className="text-lg font-semibold text-slate-700">
                        BANK WONOSOBO
                    </p>
                    <p className="mt-2 text-sm text-slate-400">
                        {failed
                            ? "Video iklan tidak dapat diputar."
                            : "Video iklan belum tersedia."}
                    </p>
                </div>
            )}
        </div>
    );
}

export default function Display({
    branches,
    branchId,
    calls,
    counters,
    settings,
}: Props) {
    usePoll(settings.poll_seconds * 1000, {
        only: ["calls", "counters", "settings"],
    });
    const [sound, setSound] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [soundError, setSoundError] = useState<string | null>(null);
    const [soundNotice, setSoundNotice] = useState<string | null>(null);
    const [carouselSection, setCarouselSection] = useState<0 | 1>(0);
    const [voiceOptions, setVoiceOptions] = useState(loadQueueVoiceOptions);
    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
    const [callTracker] = useState(() => new QueueCallTracker(branchId, calls));
    const [player] = useState(
        () =>
            new QueueAnnouncementPlayer((message) => {
                setSoundError(message);
                setSound(false);
            }, setSoundNotice),
    );

    useEffect(() => {
        player.configure(voiceOptions);
    }, [player, voiceOptions]);
    useEffect(() => {
        const engine = window.speechSynthesis;
        if (!engine) {
            return;
        }
        const refreshVoices = () =>
            setVoices(indonesianQueueVoices(engine.getVoices()));
        refreshVoices();
        engine.addEventListener("voiceschanged", refreshVoices);

        return () => engine.removeEventListener("voiceschanged", refreshVoices);
    }, []);
    useEffect(() => {
        const newCalls = callTracker.takeNew(branchId, calls);
        if (!sound || !settings.sound) {
            player.stop();
            return;
        }

        for (const call of newCalls) {
            player.announce(call);
        }
    }, [branchId, calls, callTracker, sound, settings.sound, player]);
    useEffect(() => () => player.stop(), [branchId, player]);
    useEffect(() => () => player.dispose(), [player]);
    useEffect(() => {
        const timer = window.setInterval(() => {
            setCarouselSection((section) => (section === 0 ? 1 : 0));
        }, 8000);

        return () => window.clearInterval(timer);
    }, []);
    useEffect(() => {
        const updateFullscreenState = () =>
            setIsFullscreen(Boolean(document.fullscreenElement));

        document.addEventListener("fullscreenchange", updateFullscreenState);
        updateFullscreenState();

        return () =>
            document.removeEventListener(
                "fullscreenchange",
                updateFullscreenState,
            );
    }, []);

    function updateVoiceOptions(changes: Partial<QueueVoiceOptions>) {
        const next = { ...voiceOptions, ...changes };
        setVoiceOptions(next);
        player.configure(next);
        saveQueueVoiceOptions(next);
        if (sound) {
            player.unlockAudio();
        }
    }

    function toggleSound() {
        setSoundError(null);
        setSoundNotice(null);
        if (sound) {
            player.stop();
            setSound(false);
            return;
        }

        // Speak inside the click handler to activate audio on tablet browsers.
        setSound(player.activate());
    }

    const latest = calls[0];
    return (
        <main className="relative isolate h-screen max-h-screen overflow-hidden bg-white px-5 py-7 text-slate-900 sm:px-10 lg:px-14">
            <Head title="Monitor antrean" />
            <div className="pointer-events-none absolute inset-0 -z-0 overflow-hidden" aria-hidden="true">
                <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-100/70 blur-3xl" />
                <div className="absolute -right-40 top-1/4 h-[28rem] w-[28rem] rounded-full bg-sky-100/60 blur-3xl" />
                <div className="absolute -bottom-48 left-1/3 h-96 w-96 rounded-full bg-indigo-50 blur-3xl" />
                <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(30,64,175,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(30,64,175,0.035)_1px,transparent_1px)] [background-size:32px_32px]" />
            </div>
            <div className="relative z-10">
            <header className="mb-7 flex flex-wrap items-center justify-between gap-5 border-b border-slate-100/80 pb-5">
                <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg shadow-blue-100 ring-1 ring-blue-100">
                        <img
                            src="/logo.png"
                            alt="Logo Bank Wonosobo"
                            className="h-full w-full object-contain p-1"
                        />
                    </div>
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
                            Bank Wonosobo
                        </p>
                        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                            {settings.title || "Monitor antrean"}
                        </h1>
                    </div>
                </div>
                <div className="flex flex-wrap gap-3">
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 shadow-sm">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        <select
                        aria-label="Cabang monitor"
                        className="bg-transparent p-2 text-sm font-semibold text-slate-700 outline-none"
                        value={branchId ?? ""}
                        onChange={(e) =>
                            router.get("/display", {
                                branch_id: e.target.value,
                            })
                        }
                        >
                        {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                                {b.name}
                            </option>
                        ))}
                        </select>
                    </div>
                    {!isFullscreen && (
                        <>
                            <button
                                type="button"
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 shadow-sm disabled:opacity-50"
                                aria-pressed={sound && settings.sound}
                                disabled={!settings.sound}
                                onClick={toggleSound}
                            >
                                {!settings.sound
                                    ? "Suara dinonaktifkan admin"
                                    : sound
                                      ? "Suara aktif · Matikan"
                                      : "Aktifkan suara"}
                            </button>
                            <button
                                type="button"
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 shadow-sm disabled:opacity-50"
                                disabled={!sound || !settings.sound}
                                onClick={() => {
                                    setSoundError(null);
                                    player.announce({
                                        id: "test",
                                        ticket: { ticket_code: "A001" },
                                        counter: { name: "Loket 01" },
                                    });
                                }}
                            >
                                Tes suara
                            </button>
                        </>
                    )}
                    <button
                        className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
                        onClick={() => {
                            if (document.fullscreenElement)
                                void document.exitFullscreen();
                            else
                                void document.documentElement.requestFullscreen();
                        }}
                    >
                        Layar penuh
                    </button>
                </div>
            </header>
            {!isFullscreen && <details className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <summary className="cursor-pointer text-sm font-semibold">
                    Pengaturan suara &amp; backsound
                </summary>
                <div className="mt-4 grid gap-5 md:grid-cols-3">
                    <label className="text-sm">
                        Pengisi suara Indonesia
                        <select
                            className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3"
                            value={
                                voiceOptions.voiceURI === recordedVoiceURI ||
                                voices.some(
                                    (voice) =>
                                        voice.voiceURI ===
                                        voiceOptions.voiceURI,
                                )
                                    ? voiceOptions.voiceURI
                                    : ""
                            }
                            onChange={(event) =>
                                updateVoiceOptions({
                                    voiceURI: event.target.value,
                                })
                            }
                        >
                            <option value={recordedVoiceURI}>
                                Rekaman Bank Wonosobo
                            </option>
                            <option value="">Suara otomatis perangkat</option>
                            {voices.map((voice) => (
                                <option
                                    key={voice.voiceURI}
                                    value={voice.voiceURI}
                                >
                                    {voice.name}
                                </option>
                            ))}
                        </select>
                        <span className="mt-2 block text-xs leading-5 text-slate-500">
                            {voiceOptions.voiceURI === recordedVoiceURI
                                ? "Menggunakan rekaman voice-over yang sama pada setiap monitor."
                                : `Suara otomatis: ${voices[0]?.name ?? "suara Indonesia bawaan perangkat"}.`}{" "}
                            Pilihan disimpan pada perangkat monitor ini.
                        </span>
                    </label>
                    <label className="text-sm">
                        Kecepatan baca · {voiceOptions.rate.toFixed(2)}×
                        <input
                            type="range"
                            min={0.75}
                            max={1.1}
                            step={0.01}
                            className="mt-4 w-full accent-blue-400"
                            value={voiceOptions.rate}
                            onChange={(event) =>
                                updateVoiceOptions({
                                    rate: Number(event.target.value),
                                })
                            }
                        />
                        <span className="mt-2 block text-xs text-slate-500">
                            Rekaman menggunakan kecepatan asli secara default
                            (1×).
                        </span>
                    </label>
                    <div className="space-y-3 text-sm">
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={voiceOptions.backsound}
                                onChange={(event) =>
                                    updateVoiceOptions({
                                        backsound: event.target.checked,
                                    })
                                }
                            />
                            Nada pembuka &amp; backsound lembut
                        </label>
                        <label className="block">
                            Volume backsound ·{" "}
                            {Math.round(voiceOptions.backsoundVolume * 100)}%
                            <input
                                type="range"
                                min={0}
                                max={0.5}
                                step={0.01}
                                className="mt-3 w-full accent-blue-400 disabled:opacity-50"
                                disabled={!voiceOptions.backsound}
                                value={voiceOptions.backsoundVolume}
                                onChange={(event) =>
                                    updateVoiceOptions({
                                        backsoundVolume: Number(
                                            event.target.value,
                                        ),
                                    })
                                }
                            />
                        </label>
                        <p className="text-xs leading-5 text-slate-500">
                            Nada ding-dong mendahului nomor antrean. Latar suara
                            diputar pelan selama pemanggilan.
                        </p>
                    </div>
                </div>
            </details>}
            {soundNotice && !soundError && (
                <p role="status" className="mb-6 text-sm text-amber-200">
                    {soundNotice}
                </p>
            )}
            {soundError ? (
                <p
                    role="alert"
                    className="mb-6 rounded-xl border border-amber-800 bg-amber-950 p-4 text-sm text-amber-200"
                >
                    {soundError}
                </p>
            ) : settings.sound && !sound ? (
                <p className="mb-6 text-sm text-slate-500">
                    Tekan Aktifkan suara sekali untuk membacakan nomor antrean
                    dan loket secara otomatis saat ada panggilan baru.
                </p>
            ) : null}
            <div className="mb-4 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                    Tampilan {carouselSection + 1} <span className="text-slate-300">/</span> 2
                </p>
                <div className="flex gap-2" aria-label="Navigasi carousel">
                    {[0, 1].map((section) => (
                        <button
                            key={section}
                            type="button"
                            aria-label={`Buka tampilan ${section + 1}`}
                            aria-current={carouselSection === section}
                            className={`h-2 rounded-full transition-all ${carouselSection === section ? "w-8 bg-blue-700" : "w-2 bg-slate-200"}`}
                            onClick={() => setCarouselSection(section as 0 | 1)}
                        />
                    ))}
                </div>
            </div>
            <div className={carouselSection === 0 ? "block" : "hidden"}>
            <section aria-labelledby="counters-heading" className="mb-7">
                <div className="mb-4 flex items-end justify-between gap-3">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">
                            Layanan hari ini
                        </p>
                        <h2 id="counters-heading" className="mt-1 text-xl font-bold tracking-tight">
                            Antrean setiap loket
                        </h2>
                    </div>
                    <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 sm:inline-flex">
                        Sistem aktif
                    </span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {counters.map((counter) => (
                        <article
                            key={counter.id}
                            className={`rounded-3xl border p-5 text-center shadow-sm transition-shadow hover:-translate-y-0.5 hover:shadow-lg ${
                                !counter.is_active
                                    ? "border-slate-200 bg-slate-50 text-slate-400"
                                    : counter.current
                                      ? "border-blue-300 bg-blue-50"
                                      : "border-slate-200 bg-white"
                            }`}
                        >
                            <div className="flex items-center justify-between gap-3">
                                <div className="text-left">
                                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                                        Nomor antrean
                                    </p>
                                    <h3 className="mt-1 text-xl font-bold">
                                    {counter.name}
                                    </h3>
                                </div>
                                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                    {!counter.is_active
                                        ? "Tutup"
                                        : counter.current?.status === "CALLED"
                                          ? "Dipanggil"
                                          : counter.current?.status ===
                                              "SERVING"
                                            ? "Dilayani"
                                            : "Tersedia"}
                                </span>
                            </div>
                            <div className="my-5 rounded-2xl bg-blue-50 px-4 py-5">
                                <p className="text-6xl font-black tracking-tight text-blue-700">
                                {counter.current?.ticket_code ?? "—"}
                                </p>
                            </div>
                            <p className="text-sm text-slate-500">
                                {counter.current?.service.name ??
                                    counter.services
                                        .map((service) => service.name)
                                        .join(" · ")}
                            </p>
                            {!counter.current && counter.is_active && (
                                <p className="mt-2 text-xs text-slate-500">
                                    Belum ada antrean dipanggil
                                </p>
                            )}
                            <div className="mt-5 flex items-center gap-3 rounded-2xl bg-slate-50 p-3 text-left">
                                {counter.officer ? (
                                    <>
                                        <OfficerAvatar
                                            name={counter.officer.name}
                                            photoUrl={counter.officer.photo_url}
                                        />
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                                Petugas layanan
                                            </p>
                                            <p className="truncate font-semibold text-slate-800">
                                                {counter.officer.name}
                                            </p>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-sm text-slate-400">
                                        Petugas belum ditugaskan
                                    </p>
                                )}
                            </div>
                        </article>
                    ))}
                </div>
                {counters.length === 0 && (
                    <p className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-slate-500">
                        Belum ada loket di cabang ini.
                    </p>
                )}
            </section>
            </div>
            <div className={carouselSection === 1 ? "block" : "hidden"}>
            <div className="grid items-stretch gap-7 lg:grid-cols-[1fr_1.6fr]">
                <section className="relative overflow-hidden rounded-3xl border border-blue-100 bg-blue-50 px-7 py-10 text-center shadow-sm sm:px-10 sm:py-14">
                    <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-blue-100/70" />
                    <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
                        Panggilan terbaru
                    </p>
                    <p className="relative my-8 text-8xl font-black tracking-tight text-slate-900 sm:text-9xl">
                        {latest?.ticket.ticket_code ?? "—"}
                    </p>
                    <p className="relative text-3xl font-semibold text-slate-800">
                        {latest?.counter.name ?? "Menunggu pemanggilan"}
                    </p>
                </section>
                <section
                    aria-labelledby="advertisement-heading"
                    className="min-w-0"
                >
                    <h2
                        id="advertisement-heading"
                        className="mb-4 text-lg font-semibold"
                    >
                        Video iklan
                    </h2>
                    <AdvertisementVideo
                        key={settings.video_url}
                        url={settings.video_url}
                    />
                </section>
            </div>
            </div>
            <footer className="mt-10 rounded-2xl border border-slate-200/80 bg-white/75 p-5 text-center text-lg text-slate-600  backdrop-blur-sm">
                {settings.message}
            </footer>
            </div>
        </main>
    );
}
