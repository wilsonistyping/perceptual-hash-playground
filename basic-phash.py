# PSEUDOCODE
#
# Get the average RGB value of a reference image
# Get the average RGB value of the test image
# Calculate the distance and compare to our threshold
# If distance < threshold, return match
# Else, return not match
import argparse
import math

import numpy as np
from PIL import Image


# Scores the similarity between image 1 and image 2 based on RGB distance. Lower is better.
def get_similarity_score(im1, im2):
    r1, g1, b1 = im1
    r2, g2, b2 = im2
    print(r1, g1, b1)
    return math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2)


# Calculates the average RGB value of the image. This is our basic perceptual hash.
def get_average_rgb(im):
    im.convert("RGB")
    width, height = im.size
    r_total = 0
    g_total = 0
    b_total = 0
    count = 0

    for x in range(0, width):
        for y in range(0, height):
            r, g, b = im.getpixel((x, y))
            r_total += r
            g_total += g
            b_total += b
            count += 1

    r_avg = r_total // count
    g_avg = g_total // count
    b_avg = b_total // count

    return r_avg, g_avg, b_avg


def main():
    parser = argparse.ArgumentParser(
        prog="Basic Perceptual Hash",
        description="Hashes two images based on average pixel color and finds similarity.",
    )

    parser.add_argument("--test")
    parser.add_argument("--ref")

    args = parser.parse_args()

    if args.test and args.ref:
        im1 = Image.open(args.test)
        im2 = Image.open(args.ref)

        print(im1.format, im1.size, im1.mode)
        print(im2.format, im2.size, im2.mode)

        im1_hash = get_average_rgb(im1)
        im2_hash = get_average_rgb(im2)
        print(get_similarity_score(im1_hash, im2_hash))

        im1.show()
        im2.show()


if __name__ == "__main__":
    main()
