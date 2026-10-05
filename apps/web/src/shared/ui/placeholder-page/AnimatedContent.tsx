import {
  type CSSProperties,
  type PropsWithChildren,
  useEffect,
  useRef,
  useState,
} from 'react';
import classes from './AnimatedContent.module.scss';

const ANIMATED_CONTENT_CLIP_GUARD_PX = 1;

export function AnimatedContent(props: PropsWithChildren) {
  const { children } = props;
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState<number>();
  const animatedStyle: CSSProperties | undefined =
    contentHeight === undefined ? undefined : { height: contentHeight };

  useEffect(() => {
    const contentElement = contentRef.current;

    if (contentElement === null) {
      return;
    }

    const resizeObserver = new ResizeObserver(([entry]) => {
      if (entry !== undefined) {
        setContentHeight(
          Math.ceil(entry.contentRect.height) + ANIMATED_CONTENT_CLIP_GUARD_PX
        );
      }
    });

    resizeObserver.observe(contentElement);

    return () => resizeObserver.disconnect();
  }, []);

  return (
    <div className={classes.animatedContent} style={animatedStyle}>
      <div ref={contentRef} className={classes.animatedContentInner}>
        {children}
      </div>
    </div>
  );
}
