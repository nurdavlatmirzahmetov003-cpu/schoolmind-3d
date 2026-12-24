"""Takes the printed title, counter and speech bubble out of a room picture, because the site draws live ones."""
import cv2
import numpy as np


def blend(image, patch, area, soft=9):
    return (image * (1 - area[..., None]) + patch * area[..., None]).astype(np.uint8)


def soft_box(shape, box, grow, sigma):
    area = np.zeros(shape[:2], np.float32)
    x0, y0, x1, y1 = box
    area[max(0, y0 - grow):y1 + grow, max(0, x0 - grow):x1 + grow] = 1
    return cv2.GaussianBlur(area, (0, 0), sigma)


def clean(image, room):
    h, w = image.shape[:2]
    out = image.copy()
    x0, y0, x1, y1 = room['title']                      # the ceiling goes on upwards: mirror what hangs just below
    line = min(y1 + 12, h // 4)
    patch = out.copy()
    patch[:line] = cv2.flip(out[line:2 * line], 0)
    if room.get('centre'):                              # the round crest is symmetric: its left half comes from the right one
        middle, reach = room['centre'], 176
        patch[:, middle - reach:middle] = cv2.flip(out[:, middle:middle + reach], 1)
    out = blend(out, patch, soft_box(image.shape, (0, 0, x1, y1), 9, 5))
    x0, y0, x1, y1 = room['count']                      # the floor: mirror what lies to the left of the counter
    edge = x0 - 12
    patch = out.copy()
    span = w - edge
    patch[:, edge:] = cv2.flip(out[:, edge - span:edge], 1)
    out = blend(out, patch, soft_box(image.shape, (x0, y0, w, y1), 8, 6))
    if room.get('bubble'):
        x0, y0, x1, y1 = room['bubble']
        mask = np.zeros((h, w), np.uint8)
        area = out[y0 - 6:y1 + 40, x0 - 6:x1 + 6]
        bright = (cv2.cvtColor(area, cv2.COLOR_BGR2HSV)[..., 2] > 200) & (cv2.cvtColor(area, cv2.COLOR_BGR2HSV)[..., 1] < 60)
        mask[y0 - 4:y1 + 4, x0 - 4:x1 + 4] = 255
        part = np.zeros_like(mask)
        part[y0 - 6:y1 + 40, x0 - 6:x1 + 6] = bright * 255
        count, labels = cv2.connectedComponents(part)
        keep = np.unique(labels[y0 + 10:y1 - 10, x0 + 10:x1 - 10])
        tail = np.isin(labels, keep[keep > 0]).astype(np.uint8) * 255
        mask = cv2.bitwise_or(mask, cv2.dilate(tail, np.ones((9, 9), np.uint8)))
        if room.get('fill') == 'up':                    # tall windows behind the bubble
            filled, top, bottom = out.copy(), y0 - 8, y1 + 42
            filled[top:bottom] = cv2.flip(out[2 * top - bottom:top], 0)
        elif hasattr(cv2, 'xphoto'):
            lab = cv2.cvtColor(out, cv2.COLOR_BGR2Lab)
            res = np.zeros_like(lab)
            cv2.xphoto.inpaint(lab, 255 - mask, res, cv2.xphoto.INPAINT_SHIFTMAP)
            filled = cv2.cvtColor(res, cv2.COLOR_Lab2BGR)
        else:
            filled = cv2.inpaint(out, mask, 7, cv2.INPAINT_TELEA)
        out = blend(out, filled, cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), 2))
    return out
