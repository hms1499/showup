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
  // The same stub as on the page: ink, with the seat in amber.
  pen.fillStyle = "#151a45";
  pen.fillRect(0, 0, 1080, 480);
  pen.fillStyle = "#ffb61a";
  pen.beginPath();
  pen.roundRect(80, 90, 300, 300, [102, 102, 42, 42]);
  pen.fill();
  pen.fillStyle = "#151a45";
  pen.textAlign = "center";
  pen.font = `700 150px ${font}`;
  pen.fillText(String(ticket.spot), 230, 292, 270);
  pen.textAlign = "left";
  pen.fillStyle = "#fff";
  pen.font = `700 84px ${font}`;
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
