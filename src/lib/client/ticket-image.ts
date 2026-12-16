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
  pen.fillStyle = "#151a45";
  pen.font = `800 64px ${font}`;
  pen.fillText(ticket.title, 80, 130, 920);
  pen.font = `400 40px ${font}`;
  pen.fillText(ticket.when, 80, 200, 920);
  pen.font = `800 200px ${font}`;
  pen.fillText(`Spot ${ticket.spot}`, 80, 440, 920);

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
