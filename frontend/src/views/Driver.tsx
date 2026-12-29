import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { Camera, LocateFixed } from 'lucide-react';
import { etaMinutes, stageOf, travelledKm } from '../domain/fleet';
import { formatDuration } from '../domain/routing';
import { useFleet } from '../store';
import { FleetMap } from '../ui/FleetMap';
import { Fact, Modal, Progress, Tag, kg, useNow } from '../ui/kit';

/** Shares this phone's position for one trip while `on`. */
function useGps(deliveryId: string | undefined, on: boolean) {
  const { send } = useFleet();
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    if (!on || !deliveryId) return;
    if (!navigator.geolocation || !window.isSecureContext) {
      const timer = setTimeout(() => setProblem('This browser only shares location over HTTPS or on localhost.'), 0);
      return () => clearTimeout(timer);
    }
    let last: { lat: number; lng: number } | null = null, sentAt = 0;
    const post = () => { if (last) { sentAt = Date.now(); send({ type: 'gps', deliveryId, ...last }); } };
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => { setProblem(null); last = { lat: coords.latitude, lng: coords.longitude }; if (Date.now() - sentAt > 3000) post(); },
      () => setProblem('Location is blocked or unavailable. Allow it in your browser settings.'),
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    const heartbeat = setInterval(post, 30_000); // a parked truck still counts as tracked
    return () => { navigator.geolocation.clearWatch(watch); clearInterval(heartbeat); send({ type: 'gpsOff', deliveryId }); };
  }, [deliveryId, on, send]);
  return on ? problem : null;
}

/** Shrinks a photo so it uploads quickly over mobile data. */
async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [image.width * scale, image.height * scale];
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.75);
}

function ProofForm({ onDone, onClose }: { onDone: (receivedBy: string, image: string) => void; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [signed, setSigned] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stroke = (e: PointerEvent<HTMLCanvasElement>, begin: boolean) => {
    const c = canvas.current!, box = c.getBoundingClientRect(), pen = c.getContext('2d')!;
    const x = (e.clientX - box.left) * (c.width / box.width), y = (e.clientY - box.top) * (c.height / box.height);
    if (begin) { drawing.current = true; c.setPointerCapture(e.pointerId); pen.beginPath(); pen.moveTo(x, y); return; }
    if (!drawing.current) return;
    pen.lineWidth = 3; pen.lineCap = 'round'; pen.strokeStyle = '#0f1a30';
    pen.lineTo(x, y); pen.stroke();
    setSigned(true);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!photo && !signed) return setError('Ask the receiver to sign, or add a photo.');
    onDone(name.trim(), photo ?? canvas.current!.toDataURL('image/png'));
  };

  return (
    <Modal title="Proof of delivery" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm font-semibold">Received by<input required value={name} onChange={e => setName(e.target.value)} className="mt-1 font-normal" /></label>
        <div>
          <div className="mb-1 flex justify-between text-sm font-semibold">Signature
            {signed && <button type="button" className="link" onClick={() => { canvas.current!.getContext('2d')!.clearRect(0, 0, 600, 240); setSigned(false); }}>Clear</button>}
          </div>
          <canvas ref={canvas} width={600} height={240} aria-label="Signature pad" className="w-full touch-none rounded-xl border-2 border-dashed border-[#8d939e] bg-white"
            onPointerDown={e => stroke(e, true)} onPointerMove={e => stroke(e, false)} onPointerUp={() => { drawing.current = false; }} />
        </div>
        <label className="block text-sm font-semibold"><span className="flex items-center gap-1.5"><Camera size={15} /> Or take a photo</span>
          <input type="file" accept="image/*" capture="environment" className="mt-1"
            onChange={async e => { const f = e.target.files?.[0]; if (f) setPhoto(await shrink(f).catch(() => { setError('That file is not a readable picture.'); return null; })); }} />
        </label>
        {photo && <img src={photo} alt="Photo to attach" className="max-h-40 rounded-xl" />}
        {error && <p role="alert" className="text-sm font-semibold text-stop">{error}</p>}
        <button className="btn w-full py-2.5">Confirm delivery</button>
      </form>
    </Modal>
  );
}

export function Driver() {
  const { state, deliveries, vehicles, send, user } = useFleet();
  const now = useNow();
  const [problem, setProblem] = useState('');
  const [sharing, setSharing] = useState(false);
  const [proving, setProving] = useState(false);
  const run = deliveries.find(d => d.status === 'In Transit') ?? deliveries.find(d => d.status === 'Assigned');
  const moving = run?.status === 'In Transit' && run.departedAt !== null;
  const stopped = run?.status === 'In Transit' && run.departedAt === null;
  const arrived = !!run && stageOf(state, run, now) === 'Arrived';
  const gpsProblem = useGps(run?.id, sharing && !!moving);

  const report = (e: FormEvent) => {
    e.preventDefault();
    if (!run || !problem.trim()) return;
    send({ type: 'incident', deliveryId: run.id, text: problem.trim(), driverName: user!.name });
    setProblem('');
  };

  return (
    <div className="mx-auto max-w-lg space-y-5 p-5 pb-10">
      {run ? <>
        <header>
          <Tag>{stageOf(state, run, now)}</Tag>
          <h1 className="mt-3 text-4xl leading-[1.05] font-bold">{run.to.name}</h1>
          <p className="mt-2 text-xl text-soft">{arrived ? 'You have arrived. Get a signature or photo to finish.' : moving ? `${formatDuration(etaMinutes(state, run, now))} to go, ${Math.max(0, run.km - travelledKm(state, run, now)).toFixed(1)} km` : `${run.km} km trip`}</p>
        </header>
        {run.status === 'In Transit' && <Progress done={travelledKm(state, run, now)} total={run.km} stopped={stopped} />}
        {stopped && <p role="status" className="rounded-2xl bg-[#fde8e6] p-4 font-semibold text-stop">Your report has reached dispatch. They will resume the trip once the truck is fixed.</p>}
        <FleetMap only={run.assignedVehicleId!} selected={run.id} className="h-60 w-full rounded-2xl" />
        {run.status === 'Assigned' && <button className="btn w-full !py-4 !text-lg" onClick={() => send({ type: 'start', deliveryId: run.id })}>Start trip</button>}
        {moving && <>
          <button className="btn w-full !py-4 !text-lg" onClick={() => setProving(true)}>Mark delivered</button>
          <div className="grid grid-cols-2 gap-2">
            <button className={`btn-quiet !py-3 ${sharing ? '!bg-accent !text-white' : ''}`} aria-pressed={sharing} onClick={() => setSharing(!sharing)}><LocateFixed size={17} /> {sharing ? 'Stop sharing' : 'Share location'}</button>
            <a className="btn-quiet !py-3" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${run.to.lat},${run.to.lng}`}>Open directions</a>
          </div>
          {!sharing && <p className="text-sm text-soft">Share from pickup to drop-off so dispatch can follow you and the AI learns real driving times.</p>}
          {sharing && !gpsProblem && <p role="status" className="text-sm font-medium text-soft">Dispatch and the customer can see where you are.</p>}
          {gpsProblem && <p role="alert" className="text-sm font-bold text-stop">{gpsProblem}</p>}
          <details className="card">
            <summary className="p-4 font-bold text-stop">Report a problem</summary>
            <form onSubmit={report} className="space-y-3 px-4 pb-4">
              <label className="block text-sm font-bold">What happened, and where are you?
                <textarea required rows={3} value={problem} onChange={e => setProblem(e.target.value)} className="mt-1 font-normal" />
              </label>
              <button className="btn-stop w-full">Send to dispatch</button>
            </form>
          </details>
        </>}
        <dl className="grid grid-cols-2 gap-5 border-t border-line pt-5">
          <Fact name="Pick up at">{run.from.name}</Fact><Fact name="Load">{kg(run.packageWeight)}</Fact>
          <Fact name="Truck">{vehicles.find(v => v.id === run.assignedVehicleId)?.registrationNumber}</Fact><Fact name="Delivery">{run.id}</Fact>
        </dl>
        {proving && <ProofForm onClose={() => setProving(false)} onDone={(receivedBy, image) => { send({ type: 'deliver', deliveryId: run.id }, { receivedBy, image }); setSharing(false); setProving(false); }} />}
      </> : <header><h1 className="text-4xl leading-tight font-bold">No trip right now</h1><p className="mt-2 text-lg text-soft">Dispatch will assign your next delivery. It appears here by itself.</p></header>}
      {deliveries.some(d => d.status === 'Delivered') && (
        <section>
          <h2 className="mt-4 mb-1 text-2xl font-bold">Delivered</h2>
          <ul className="divide-y divide-line">{deliveries.filter(d => d.status === 'Delivered').map(d => <li key={d.id} className="flex justify-between py-2"><b>{d.to.name}</b><span className="text-soft">{d.id}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}
