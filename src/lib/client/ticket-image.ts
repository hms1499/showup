import { encode } from "uqr";

/** A picture of the ticket that works at the door without signing in or a connection. */
export async function saveTicketImage(ticket: {
  code: string;
  title: string;
  when: string;
  spot: number;
}): Promise<void> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1600;
  const pen = canvas.getContext("2d")!;
  const font = getComputedStyle(document.body).fontFamily;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, 1080, 1600);
  // The same stub as on the page: the event's floor, with the guest's chair on it.
  pen.fillStyle = getComputedStyle(document.body).getPropertyValue("--room-floor");
  pen.fillRect(0, 0, 1080, 480);
  pen.save();
  pen.translate(220, 235);
  pen.scale(9.5, 9.5);
  pen.fillStyle = pen.strokeStyle = "#d9330f";
  pen.beginPath();
  pen.roundRect(-12.2, -12.7, 24.4, 20.4, 6.5);
  pen.fill();
  pen.lineWidth = 4.6;
  pen.lineCap = "round";
  pen.stroke(new Path2D("M-12.5 11Q0 19 12.5 11"));
  pen.restore();
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.font = `600 124px ${font}`;
  pen.fillText(String(ticket.spot), 220, 255, 190);
  pen.textAlign = "left";
  pen.fillStyle = "#161c18";
  pen.font = `650 84px ${font}`;
  pen.fillText(`Spot ${ticket.spot}`, 430, 190, 570);
  pen.font = `600 48px ${font}`;
  pen.fillText(ticket.title, 430, 275, 570);
  pen.font = `400 40px ${font}`;
  pen.fillText(ticket.when, 430, 340, 570);

  const { size, data } = encode(ticket.code, { border: 2 });
  const cell = Math.floor(920 / size);
  pen.fillStyle = "#000";
  data.forEach((row, y) =>
    row.forEach((dark, x) => dark && pen.fillRect(80 + x * cell, 540 + y * cell, cell, cell)),
  );

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
  if (!blob) throw new Error("The browser couldn't draw the ticket");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `showup-spot-${ticket.spot}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
