import { useReducedMotion } from "framer-motion";
import { Calendar, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { formatIst } from "@/utils/dateIst";
import { cn } from "@/lib/utils";

export type CarouselEvent = {
  id: string;
  title: string;
  startDate: string;
  startTime?: string;
  location?: { name?: string };
  category?: string;
  attendeeCount?: number;
  imageUrl?: string;
};

export function EventCarousel({
  events,
  hrefFor,
  className,
}: {
  events: CarouselEvent[];
  hrefFor?: (id: string) => string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  if (!events.length) return null;

  if (reduced) {
    return (
      <div className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-3", className)}>
        {events.map((event) => (
          <EventSlide key={event.id} event={event} href={hrefFor?.(event.id)} tilt={false} />
        ))}
      </div>
    );
  }

  return (
    <Carousel opts={{ align: "start", loop: events.length > 2 }} className={cn("w-full", className)}>
      <CarouselContent>
        {events.map((event) => (
          <CarouselItem key={event.id} className="basis-[85%] sm:basis-1/2 lg:basis-1/3">
            <EventSlide event={event} href={hrefFor?.(event.id)} tilt />
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious className="hidden sm:flex" />
      <CarouselNext className="hidden sm:flex" />
    </Carousel>
  );
}

function EventSlide({
  event,
  href,
  tilt,
}: {
  event: CarouselEvent;
  href?: string;
  tilt: boolean;
}) {
  const inner = (
    <article
      className={cn(
        "group relative h-52 overflow-hidden rounded-[20px] border bg-card shadow-sm",
        tilt && "transition-transform duration-300 hover:[transform:perspective(900px)_rotateY(-6deg)_rotateX(3deg)]"
      )}
    >
      {event.imageUrl ? (
        <img src={event.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary/70 to-secondary/80" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
      <div className="relative z-10 flex h-full flex-col justify-end p-4 text-white">
        {event.category ? (
          <Badge variant="secondary" className="mb-2 w-fit">
            {event.category}
          </Badge>
        ) : null}
        <h3 className="font-display text-xl leading-tight">{event.title}</h3>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-white/80">
          <Calendar className="h-3.5 w-3.5" />
          {formatIst(event.startDate, "MMM d")}
          {event.startTime ? ` · ${event.startTime}` : ""}
        </p>
        {event.location?.name ? (
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/70">
            <MapPin className="h-3.5 w-3.5" />
            {event.location.name}
          </p>
        ) : null}
      </div>
    </article>
  );

  if (href) {
    return (
      <Link to={href} className="block">
        {inner}
      </Link>
    );
  }
  return inner;
}
